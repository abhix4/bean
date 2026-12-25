import { Hono } from 'hono';
import { z } from 'zod';
import { documentService } from '../services/documents/document.service';
import { medicalService } from '../services/documents/medical.service';
import { medicalRepository } from '../repositories/medical.repository';
import type { ReportsEnv } from './reports';
import type { DocumentProcessor } from '../services/documents/processor';
import {
  medicalPagingSchema,
  documentTypeSchema,
} from '../../../../packages/shared/src/medical';
import { reportConfig } from '../services/reports/storage.service';
import { AppError } from '../utils/errors';
const id = z.string().uuid();
const consent = z
  .object({ consent: z.literal(true), password: z.string().max(1024).optional() })
  .strict();
const page = medicalPagingSchema;
export function createMedicalRoutes(override?: DocumentProcessor) {
  const routes = new Hono<ReportsEnv>();
  routes.use('*', async (c, next) => {
    c.header('Cache-Control', 'private, no-store');
    c.header('X-Content-Type-Options', 'nosniff');
    await next();
  });
  const docs = (c: { env: ReportsEnv['Bindings']; get: (key: 'userId') => string }) =>
    documentService(c.env, c.get('userId'), override);
  const medical = (c: { env: ReportsEnv['Bindings']; get: (key: 'userId') => string }) =>
    medicalService(c.env.DB, c.get('userId'));
  const key = (value: string | undefined) => z.string().min(1).max(200).parse(value);
  routes.get('/documents', async (c) => {
    const q = page.parse(c.req.query());
    return c.json(await docs(c).list(q.limit, q.page));
  });
  routes.post('/documents', async (c) => {
    if (!c.req.header('Content-Type')?.toLowerCase().startsWith('multipart/form-data;'))
      throw new AppError(415, 'INVALID_UPLOAD_TYPE', 'Use multipart/form-data.');
    const form = await c.req.formData(),
      keys = [...form.keys()];
    if (
      keys.some(
        (k) =>
          !['file', 'dataClass', 'documentType', 'password'].includes(k) ||
          form.getAll(k).length !== 1,
      )
    )
      throw new AppError(
        400,
        'INVALID_UPLOAD',
        'Provide one document and its classification.',
      );
    const file = form.get('file');
    if (!(file instanceof File))
      throw new AppError(400, 'FILE_REQUIRED', 'Choose a medical document.');
    if (file.size > reportConfig(c.env).maxBytes)
      throw new AppError(
        413,
        'FILE_TOO_LARGE',
        'This document exceeds the upload limit.',
      );
    const result = await docs(c).upload(
      file,
      z.enum(['synthetic', 'real']).parse(form.get('dataClass')),
      documentTypeSchema.parse(form.get('documentType') ?? 'unknown'),
      z
        .string()
        .max(1024)
        .optional()
        .parse(form.get('password') ?? undefined),
    );
    return c.json(
      { data: result.document, duplicate: result.duplicate },
      result.duplicate ? 200 : 201,
    );
  });
  routes.get('/documents/:id', async (c) =>
    c.json({ data: await docs(c).get(id.parse(c.req.param('id'))) }),
  );
  routes.patch('/documents/:id', async (c) => {
    const body = z
      .object({
        documentType: documentTypeSchema,
        revision: z.number().int().nonnegative(),
      })
      .strict()
      .parse(await c.req.json());
    return c.json({
      data: await docs(c).setType(
        id.parse(c.req.param('id')),
        body.documentType,
        body.revision,
      ),
    });
  });
  routes.get('/documents/:id/file', async (c) => {
    const { report, object } = await docs(c).file(id.parse(c.req.param('id')));
    return new Response(object.body, {
      headers: {
        'Content-Type': report.mimeType,
        'Content-Length': String(object.size),
        'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(report.originalFilename)}`,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'; sandbox",
        'Cross-Origin-Resource-Policy': 'same-origin',
      },
    });
  });
  for (const operation of ['classify', 'extract'] as const)
    routes.post('/documents/:id/' + operation, async (c) => {
      const body = consent.parse(await c.req.json());
      const result = await docs(c)[operation](
        id.parse(c.req.param('id')),
        body.consent,
        body.password,
        c.req.raw.signal,
      );
      return c.json(
        { data: result },
        result.document.reportStatus === 'processing' ? 202 : 200,
      );
    });
  routes.get('/documents/:id/extractions', async (c) => {
    const q = page.parse(c.req.query()),
      documentId = id.parse(c.req.param('id')),
      repo = medicalRepository(c.env.DB, c.get('userId'));
    await repo.document(documentId);
    const rows = await repo.all(
      'SELECT id,kind,version,original_json,inspection_json,created_at FROM document_extractions WHERE document_id=? AND user_id=? ORDER BY created_at DESC LIMIT ? OFFSET ?',
      [documentId, c.get('userId'), q.limit + 1, (q.page - 1) * q.limit],
    );
    return c.json({
      data: rows.slice(0, q.limit).map((r) => ({
        id: r.id,
        kind: r.kind,
        version: r.version,
        original: JSON.parse(String(r.original_json)),
        inspection: JSON.parse(String(r.inspection_json)),
        createdAt: r.created_at,
      })),
      meta: { ...q, hasMore: rows.length > q.limit },
    });
  });
  routes.delete('/documents/:id', async (c) => {
    await docs(c).remove(id.parse(c.req.param('id')), 'keep');
    return c.json({ data: { deleted: true, confirmedRecords: 'retained' } });
  });
  routes.get('/prescriptions', async (c) => {
    const q = page
      .extend({ includeDrafts: z.enum(['true', 'false']).default('false') })
      .parse(c.req.query());
    return c.json(
      await medical(c).listPrescriptions(q.limit, q.page, q.includeDrafts === 'true'),
    );
  });
  routes.get('/prescriptions/compare', async (c) => {
    const q = z.object({ left: id, right: id }).strict().parse(c.req.query());
    return c.json({ data: await medical(c).compare(q.left, q.right) });
  });
  routes.get('/prescriptions/:id', async (c) =>
    c.json({ data: await medical(c).prescription(id.parse(c.req.param('id'))) }),
  );
  routes.patch('/prescriptions/:id', async (c) =>
    c.json({
      data: await medical(c).reviewPrescription(
        id.parse(c.req.param('id')),
        await c.req.json(),
      ),
    }),
  );
  routes.patch('/prescriptions/:id/items/:itemId', async (c) =>
    c.json({
      data: await medical(c).reviewItem(
        id.parse(c.req.param('id')),
        id.parse(c.req.param('itemId')),
        await c.req.json(),
      ),
    }),
  );
  routes.post('/prescriptions/:id/confirm', async (c) =>
    c.json({
      data: await medical(c).confirm(id.parse(c.req.param('id')), await c.req.json()),
    }),
  );
  routes.get('/medications', async (c) => {
    const q = page
      .extend({ status: z.enum(['active', 'ended', 'discontinued']).optional() })
      .parse(c.req.query());
    return c.json(await medical(c).medications(q.limit, q.page, q.status));
  });
  routes.get('/medication-entries/:key', async (c) =>
    c.json({ data: await medical(c).medicationEntry(key(c.req.param('key'))) }),
  );
  routes.post('/medication-entries', async (c) =>
    c.json(
      {
        data: await medical(c).confirmMedicationEntry(
          await c.req.json(),
          key(c.req.header('Idempotency-Key')),
        ),
      },
      201,
    ),
  );
  routes.post('/medications', async (c) =>
    c.json(
      {
        data: await medical(c).createMedication(
          await c.req.json(),
          key(c.req.header('Idempotency-Key')),
        ),
      },
      201,
    ),
  );
  routes.patch('/medications/:id', async (c) =>
    c.json({
      data: await medical(c).reconcileMedication(
        id.parse(c.req.param('id')),
        await c.req.json(),
      ),
    }),
  );
  routes.post('/medications/:id/schedules', async (c) =>
    c.json(
      {
        data: await medical(c).setSchedule(
          id.parse(c.req.param('id')),
          await c.req.json(),
          key(c.req.header('Idempotency-Key')),
        ),
      },
      201,
    ),
  );
  routes.get('/medication-schedules', async (c) => {
    const q = page.extend({ date: z.iso.date() }).parse(c.req.query());
    return c.json(await medical(c).schedule(q.date, q.limit, q.page));
  });
  routes.post('/medication-logs', async (c) =>
    c.json(
      {
        data: await medical(c).logAdherence(
          await c.req.json(),
          key(c.req.header('Idempotency-Key')),
        ),
      },
      201,
    ),
  );
  routes.get('/medication-logs', async (c) => {
    const q = page
      .extend({
        medicationId: id.optional(),
        from: z.iso.datetime({ offset: true }).optional(),
        to: z.iso.datetime({ offset: true }).optional(),
      })
      .parse(c.req.query());
    const where: string[] = [],
      values: unknown[] = [];
    if (q.medicationId) {
      where.push('medication_id=?');
      values.push(q.medicationId);
    }
    if (q.from) {
      where.push("json_extract(payload_json,'$.occurredAt')>=?");
      values.push(q.from);
    }
    if (q.to) {
      where.push("json_extract(payload_json,'$.occurredAt')<=?");
      values.push(q.to);
    }
    return c.json(
      await medical(c).page(
        'medication_logs',
        q.limit,
        q.page,
        where.join(' AND '),
        values,
      ),
    );
  });
  for (const [path, table] of [
    ['test-orders', 'test_orders'],
    ['appointments', 'appointments'],
  ] as const) {
    routes.get('/' + path, async (c) => {
      const q = page
        .extend({
          status: z.enum(['pending', 'completed', 'cancelled']).optional(),
          from: z.iso.date().optional(),
          to: z.iso.date().optional(),
        })
        .parse(c.req.query());
      const where: string[] = [],
        values: unknown[] = [];
      if (q.status) {
        where.push("json_extract(payload_json,'$.status')=?");
        values.push(q.status);
      }
      if (q.from) {
        where.push("json_extract(payload_json,'$.date')>=?");
        values.push(q.from);
      }
      if (q.to) {
        where.push("json_extract(payload_json,'$.date')<=?");
        values.push(q.to);
      }
      return c.json(
        await medical(c).page(table, q.limit, q.page, where.join(' AND '), values),
      );
    });
    routes.post('/' + path, async (c) =>
      c.json(
        {
          data: await medical(c).saveWork(
            table,
            await c.req.json(),
            key(c.req.header('Idempotency-Key')),
          ),
        },
        201,
      ),
    );
    routes.patch('/' + path + '/:id', async (c) =>
      c.json({
        data: await medical(c).updateWork(
          table,
          id.parse(c.req.param('id')),
          await c.req.json(),
        ),
      }),
    );
  }
  routes.post('/treatment-events', async (c) =>
    c.json(
      {
        data: await medical(c).treatment(
          await c.req.json(),
          key(c.req.header('Idempotency-Key')),
        ),
      },
      201,
    ),
  );
  routes.get('/treatment-events', async (c) => {
    const q = page.parse(c.req.query());
    return c.json(await medical(c).page('treatment_events', q.limit, q.page));
  });
  routes.get('/medical-timeline', async (c) => {
    const q = page
      .extend({
        from: z.iso.date().optional(),
        to: z.iso.date().optional(),
        type: z
          .enum([
            'document',
            'laboratory',
            'prescription',
            'medications',
            'test_orders',
            'appointments',
            'treatment_events',
          ])
          .optional(),
      })
      .parse(c.req.query());
    return c.json(await medical(c).timeline(q.limit, q.page, q.from, q.to, q.type));
  });
  return routes;
}
