import { operation } from '../utils/operation';
import { localProcessing } from '../services/knowledge/local-processing';
import { studioService } from '../services/knowledge/studio';
import { Hono } from 'hono';
import { z } from 'zod';
import {
  knowledgeAdapters,
  type KnowledgeEnvironment,
} from '../services/knowledge/adapters';
import { knowledgeService } from '../services/knowledge/service';
import {
  extractionSchema,
  registrationSchema,
  searchSchema,
} from '../../../../packages/knowledge/src/types';
import { AppError } from '../utils/errors';
import {
  freeSync,
  syncStartSchema,
  syncBatchSchema,
} from '../services/knowledge/free-sync';
import { quota } from '../../../../packages/knowledge/src/budget';

const idSchema = z.string().regex(/^[a-f0-9]{64}$/);
const paging = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(30),
  offset: z.coerce.number().int().min(0).max(100000).default(0),
});
export function createKnowledgeRoutes() {
  const routes = new Hono<{
    Bindings: KnowledgeEnvironment;
    Variables: { userId: string; knowledgeUploadStage?: string };
  }>();
  routes.use('/admin/knowledge/*', async (c, next) => {
    c.header('Cache-Control', 'private, no-store');
    c.header('X-Content-Type-Options', 'nosniff');
    const admins = new Set(
      (c.env.KNOWLEDGE_ADMIN_UIDS || '')
        .split(',')
        .map((v) => v.trim())
        .filter(Boolean),
    );
    if (!admins.has(c.get('userId')))
      throw new AppError(
        403,
        'KNOWLEDGE_ADMIN_REQUIRED',
        'Knowledge administration requires administrator access.',
      );
    const requestOrigin = c.req.header('Origin');
    if (
      c.env.KNOWLEDGE_LOCAL_MODE === 'true' &&
      (c.req.header('Sec-Fetch-Site') === 'cross-site' ||
        (requestOrigin &&
          !new Set(
            (
              c.env.KNOWLEDGE_STUDIO_ORIGINS ||
              'http://127.0.0.1:5173,http://localhost:5173'
            ).split(','),
          ).has(requestOrigin)))
    )
      throw new AppError(
        403,
        'STUDIO_ORIGIN_DENIED',
        'This origin is not authorized for the local studio.',
      );
    if (
      c.env.KNOWLEDGE_LOCAL_MODE === 'true' &&
      !['localhost', '127.0.0.1'].includes(new URL(c.req.url).hostname)
    )
      throw new AppError(
        403,
        'LOCAL_MODE_ONLY',
        'Local knowledge mode requires a loopback development server.',
      );
    if (
      !['GET', 'HEAD'].includes(c.req.method) &&
      !c.req.path.endsWith('/search') &&
      c.env.KNOWLEDGE_DB
    ) {
      await studioService(c.env).audit(
        c.get('userId'),
        'request:' + c.req.method,
        c.req.path,
        { phase: 'intent' },
      );
    }
    await next();
  });
  const service = (env: KnowledgeEnvironment) => knowledgeService(knowledgeAdapters(env));
  const sync = (env: KnowledgeEnvironment) => {
    if (
      env.KNOWLEDGE_CLOUD_SYNC_ENABLED !== 'true' &&
      env.KNOWLEDGE_LOCAL_MODE !== 'true'
    )
      throw new AppError(
        503,
        'CLOUD_SYNC_DISABLED',
        'Cloud synchronization is opt-in. Use the fully local pipeline; no billing activation or plan upgrade is automatic.',
      );
    return freeSync(knowledgeAdapters(env));
  };
  routes.patch('/admin/knowledge/documents/:id/metadata', async (c) =>
    c.json({
      data: await studioService(c.env).metadata(
        idSchema.parse(c.req.param('id')),
        await c.req.json(),
        c.get('userId'),
      ),
    }),
  );
  routes.post('/admin/knowledge/documents/:id/lifecycle', async (c) => {
    const input = z
      .object({ state: z.enum(['draft', 'review', 'archived']) })
      .strict()
      .parse(await c.req.json());
    return c.json({
      data: await studioService(c.env).lifecycle(
        idSchema.parse(c.req.param('id')),
        input.state,
        c.get('userId'),
      ),
    });
  });
  routes.get('/admin/knowledge/documents/:id/history', async (c) =>
    c.json(await studioService(c.env).history(idSchema.parse(c.req.param('id')))),
  );
  routes.get('/admin/knowledge/audit', async (c) =>
    c.json({
      data: (
        await knowledgeAdapters(c.env)
          .db.prepare(
            'SELECT * FROM knowledge_admin_audit ORDER BY created_at DESC LIMIT 100',
          )
          .all()
      ).results,
    }),
  );
  routes.get('/admin/knowledge/overview', async (c) => {
    const { db } = knowledgeAdapters(c.env);
    const queries = [
      'SELECT state,COUNT(*) AS count FROM knowledge_document_versions GROUP BY state',
      'SELECT kind,COUNT(*) AS count,SUM(token_count) AS tokens FROM knowledge_chunks GROUP BY kind',
      'SELECT * FROM knowledge_ingestion_jobs ORDER BY updated_at DESC LIMIT 30',
      'SELECT * FROM knowledge_ingestion_events ORDER BY created_at DESC LIMIT 50',
      'SELECT COUNT(*) AS count FROM knowledge_documents',
      'SELECT * FROM knowledge_admin_audit ORDER BY created_at DESC LIMIT 30',
      'SELECT COUNT(*) AS count FROM knowledge_dev_vectors',
    ];
    const results = await db.batch<Record<string, unknown>>(
      queries.map((sql) => db.prepare(sql)),
    );
    return c.json({
      states: results[0].results,
      chunks: results[1].results,
      jobs: results[2].results,
      events: results[3].results,
      documents: results[4].results,
      audit: results[5].results,
      embeddings:
        c.env.KNOWLEDGE_LOCAL_MODE === 'true'
          ? {
              count: results[6].results[0]?.count,
              classification: 'measured local D1 vectors; excludes offline CLI cache',
            }
          : { count: null, classification: 'Vectorize inventory unavailable' },
      usage: {
        classification: 'unavailable',
        note: 'Embedding and storage billing usage is not measured by these document counts.',
      },
    });
  });
  routes.get('/admin/knowledge/documents/:id/pdf', async (c) => {
    const v = await service(c.env).version(idSchema.parse(c.req.param('id')));
    if (!v.original_key.endsWith('.pdf'))
      throw new AppError(
        409,
        'MULTIPART_SOURCE',
        'This source was synchronized in parts. Review the original PDF in the local ingestion directory.',
      );
    const object = await c.env.KNOWLEDGE_BUCKET!.get(v.original_key);
    if (!object) throw new AppError(404, 'PDF_NOT_FOUND', 'Original PDF unavailable.');
    c.header('Content-Type', 'application/pdf');
    c.header('Content-Disposition', 'inline; filename="source.pdf"');
    c.header('Content-Security-Policy', "default-src 'none'; sandbox");
    return c.body(object.body);
  });
  routes.get('/admin/knowledge/cloud-budget', async (c) =>
    c.json(await sync(c.env).budget()),
  );
  routes.put('/admin/knowledge/cloud-budget', async (c) => {
    const metrics = z
      .object(
        Object.fromEntries(
          Object.keys(quota).map((key) => [
            key,
            z.number().nonnegative().finite().optional(),
          ]),
        ),
      )
      .strict();
    const body = z
      .object({
        baseline: metrics,
        observedAt: z.iso.datetime(),
        threshold: z.number().min(0.1).max(0.9).optional(),
        reserve: z.number().min(0.1).max(0.8).optional(),
      })
      .strict()
      .parse(await c.req.json());
    const result = await sync(c.env).baseline(body);
    await studioService(c.env).audit(c.get('userId'), 'budget:snapshot', 'account', body);
    return c.json(result);
  });
  routes.post('/admin/knowledge/sync', async (c) =>
    c.json(
      await sync(c.env).start(syncStartSchema.parse(await c.req.json()), c.get('userId')),
    ),
  );
  routes.get('/admin/knowledge/sync/:session', async (c) =>
    c.json(await sync(c.env).progress(z.uuid().parse(c.req.param('session')))),
  );
  routes.put(
    '/admin/knowledge/sync/:session/:kind{source|artifact}/:ordinal',
    async (c) => {
      const id = z.uuid().parse(c.req.param('session')),
        kind = z.enum(['source', 'artifact']).parse(c.req.param('kind')),
        ordinal = z.coerce
          .number()
          .int()
          .min(0)
          .max(100000)
          .parse(c.req.param('ordinal'));
      const checksum = idSchema.parse(c.req.header('X-Content-SHA256'));
      const label = z
        .string()
        .regex(/^[a-z0-9.-]{1,120}$/)
        .parse(c.req.header('X-Artifact-Label') || kind);
      return c.json(
        await sync(c.env).upload(
          id,
          kind,
          ordinal,
          new Uint8Array(await c.req.arrayBuffer()),
          checksum,
          label,
        ),
      );
    },
  );
  routes.put('/admin/knowledge/sync/:session/chunks/:ordinal', async (c) =>
    c.json(
      await sync(c.env).chunks(
        z.uuid().parse(c.req.param('session')),
        z.coerce.number().int().min(0).max(100000).parse(c.req.param('ordinal')),
        syncBatchSchema.parse(await c.req.json()),
      ),
    ),
  );
  routes.post('/admin/knowledge/sync/:session/index/:ordinal', async (c) => {
    const body = z
      .object({ acceptUncertain: z.boolean().default(false) })
      .strict()
      .parse(await c.req.json());
    return c.json(
      await sync(c.env).index(
        z.uuid().parse(c.req.param('session')),
        z.coerce.number().int().min(0).max(100000).parse(c.req.param('ordinal')),
        body.acceptUncertain,
      ),
    );
  });
  routes.post('/admin/knowledge/sync/:session/cancel', async (c) =>
    c.json(await sync(c.env).cancel(z.uuid().parse(c.req.param('session')))),
  );
  routes.post('/admin/knowledge/sync/:session/finish', async (c) =>
    c.json(await sync(c.env).finish(z.uuid().parse(c.req.param('session')))),
  );
  routes.post('/admin/knowledge/documents/:id/prune-retired-vectors', async (c) =>
    c.json(await sync(c.env).pruneRetired(idSchema.parse(c.req.param('id')))),
  );
  routes.post('/admin/knowledge/documents', async (c) => {
    c.set('knowledgeUploadStage', 'content_type');
    if (!c.req.header('Content-Type')?.toLowerCase().startsWith('multipart/form-data;'))
      throw new AppError(415, 'INVALID_UPLOAD_TYPE', 'Use multipart/form-data.');
    c.set('knowledgeUploadStage', 'read_multipart');
    const form = await operation(
      'KNOWLEDGE_MULTIPART_FAILED',
      'Could not read the PDF upload. Reselect the PDF and retry.',
      () => c.req.formData(),
    );
    c.set('knowledgeUploadStage', 'validate_upload_fields');
    if (
      [...form.keys()].some(
        (k) => !['file', 'metadata'].includes(k) || form.getAll(k).length !== 1,
      )
    )
      throw new AppError(400, 'INVALID_UPLOAD', 'Provide one PDF and metadata.');
    const file = form.get('file'),
      metadata = form.get('metadata');
    if (!(file instanceof File) || typeof metadata !== 'string')
      throw new AppError(400, 'INVALID_UPLOAD', 'Provide one PDF and metadata.');
    c.set('knowledgeUploadStage', 'validate_metadata');
    const parsedMetadata = registrationSchema.parse(JSON.parse(metadata));
    c.set('knowledgeUploadStage', 'register_source');
    const result = await service(c.env).register(file, parsedMetadata, c.get('userId'));
    c.set('knowledgeUploadStage', 'record_registration_audit');
    await studioService(c.env).audit(
      c.get('userId'),
      'document:register',
      result.version.id,
    );
    return c.json(result, result.duplicate ? 200 : 201);
  });
  routes.get('/admin/knowledge/documents', async (c) => {
    const page = paging.parse(c.req.query());
    return c.json({ data: await service(c.env).list(page.limit, page.offset), ...page });
  });
  routes.get('/admin/knowledge/documents/:id', async (c) =>
    c.json({ data: await service(c.env).version(idSchema.parse(c.req.param('id'))) }),
  );
  routes.get('/admin/knowledge/documents/:id/chunks', async (c) => {
    const page = paging.parse(c.req.query());
    const focus = c.req.query('focus');
    if (focus) {
      const found = await knowledgeAdapters(c.env)
        .db.prepare(
          `SELECT position FROM (
            SELECT row_number() OVER (ORDER BY page_start,kind,id) AS position,id
            FROM knowledge_chunks WHERE document_version_id=?
          ) WHERE id=?`,
        )
        .bind(idSchema.parse(c.req.param('id')), idSchema.parse(focus))
        .first<{ position: number }>();
      if (!found)
        throw new AppError(404, 'CHUNK_NOT_FOUND', 'Chunk not found in this version.');
      page.offset = Math.floor((found.position - 1) / page.limit) * page.limit;
    }
    return c.json({
      data: await service(c.env).chunks(
        idSchema.parse(c.req.param('id')),
        page.limit,
        page.offset,
      ),
      ...page,
    });
  });
  routes.post('/admin/knowledge/documents/:id/process', async (c) =>
    c.json(await localProcessing(c.env).start(idSchema.parse(c.req.param('id')))),
  );
  routes.get('/admin/knowledge/documents/:id/process', async (c) =>
    c.json(await localProcessing(c.env).status(idSchema.parse(c.req.param('id')))),
  );
  routes.post('/admin/knowledge/documents/:id/process/finish', async (c) =>
    c.json(await localProcessing(c.env).finish(idSchema.parse(c.req.param('id')))),
  );
  routes.post('/admin/knowledge/documents/:id/ingest', async (c) =>
    c.json(
      await service(c.env).ingest(
        idSchema.parse(c.req.param('id')),
        extractionSchema.parse(await c.req.json()),
      ),
    ),
  );
  routes.post('/admin/knowledge/documents/:id/retry', async (c) =>
    c.json(await service(c.env).retry(idSchema.parse(c.req.param('id')))),
  );
  routes.post('/admin/knowledge/documents/:id/verify', async (c) =>
    c.json(await service(c.env).verify(idSchema.parse(c.req.param('id')))),
  );
  routes.post('/admin/knowledge/documents/:id/publish', async (c) => {
    const review = z
      .object({
        reviewedSourceAndExtraction: z.literal(true),
        notes: z.string().trim().min(10).max(2000),
      })
      .strict()
      .parse(await c.req.json());
    const id = idSchema.parse(c.req.param('id'));
    const result = await service(c.env).publish(id, c.get('userId'), review.notes);
    await studioService(c.env).audit(c.get('userId'), 'document:publish', id);
    return c.json({ data: result });
  });
  routes.post('/admin/knowledge/documents/:id/retire', async (c) => {
    const id = idSchema.parse(c.req.param('id'));
    const result = await service(c.env).retire(id);
    await studioService(c.env).audit(c.get('userId'), 'document:retire', id);
    return c.json({ data: result });
  });
  routes.post('/admin/knowledge/search', async (c) => {
    const query = searchSchema.parse(await c.req.json());
    if (c.env.KNOWLEDGE_LOCAL_MODE !== 'true')
      await sync(c.env).reserveSearch(query.query);
    const report = await service(c.env).searchReport(
      query.query,
      query.limit,
      query.options,
    );
    return c.json({
      data: report.results,
      evidence: report.evidence,
      ...(query.debug ? { debug: report.debug } : {}),
      claimSupportValidated: false,
    });
  });
  return routes;
}
