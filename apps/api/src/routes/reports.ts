import { Hono } from 'hono';
import { z } from 'zod';
import { reportService } from '../services/reports/report.service';
import {
  reportConfig,
  type ReportEnvironment,
} from '../services/reports/storage.service';
import type { ReportExtractor } from '../ai/report-extraction/extractor';
import { originalFile, parseUpload } from './document-file';
export type ReportsEnv = { Bindings: ReportEnvironment; Variables: { userId: string } };
const id = z.string().uuid();
const paging = z
  .object({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().min(1).max(100).default(25),
  })
  .strict();
export function createReportRoutes(override?: ReportExtractor) {
  const routes = new Hono<ReportsEnv>();
  routes.use('/reports*', async (c, next) => {
    c.header('Cache-Control', 'private, no-store');
    c.header('X-Content-Type-Options', 'nosniff');
    await next();
  });
  const service = (c: { env: ReportEnvironment; get: (key: 'userId') => string }) =>
    reportService(c.env, c.get('userId'), override);
  routes.post('/reports', async (c) => {
    const { file, dataClass, password } = await parseUpload(
      c.req,
      reportConfig(c.env).maxBytes,
      'report',
    );
    const result = await service(c).upload(file, dataClass, password);
    return c.json(
      { data: result.report, duplicate: result.duplicate },
      result.duplicate ? 200 : 201,
    );
  });
  routes.get('/reports', async (c) => {
    const q = paging.parse(c.req.query());
    return c.json(await service(c).list(q.limit, q.page));
  });
  routes.get('/reports/:id', async (c) =>
    c.json({ data: await service(c).get(id.parse(c.req.param('id'))) }),
  );
  routes.get('/reports/:id/file', async (c) => {
    return originalFile(await service(c).file(id.parse(c.req.param('id'))));
  });
  // Durable timestamps in D1 rate-limit extraction starts across Worker instances.
  routes.post('/reports/:id/extract', async (c) => {
    const body = z
      .object({ consent: z.literal(true), password: z.string().max(1024).optional() })
      .strict()
      .parse(await c.req.json());
    const result = await service(c).extract(
      id.parse(c.req.param('id')),
      body.consent,
      c.req.raw.signal,
      body.password,
    );
    return c.json({ data: result }, result.status === 'processing' ? 202 : 200);
  });
  routes.get('/reports/:id/extractions', async (c) => {
    const q = paging
      .extend({ history: z.enum(['true', 'false']).default('false') })
      .parse(c.req.query());
    return c.json(
      await service(c).extractions(
        id.parse(c.req.param('id')),
        q.limit,
        q.page,
        q.history === 'true',
      ),
    );
  });
  routes.patch('/reports/:id/extractions/:extractionId', async (c) =>
    c.json({
      data: await service(c).review(
        id.parse(c.req.param('id')),
        id.parse(c.req.param('extractionId')),
        await c.req.json(),
      ),
    }),
  );
  routes.post('/reports/:id/confirm', async (c) =>
    c.json({
      data: await service(c).confirm(id.parse(c.req.param('id')), await c.req.json()),
    }),
  );
  routes.delete('/reports/:id', async (c) => {
    const q = z
      .object({ measurements: z.enum(['keep', 'delete']).default('keep') })
      .strict()
      .parse(c.req.query());
    await service(c).remove(id.parse(c.req.param('id')), q.measurements);
    return c.json({
      data: {
        deleted: true,
        measurements: q.measurements === 'keep' ? 'retained' : 'deleted',
      },
    });
  });
  return routes;
}
