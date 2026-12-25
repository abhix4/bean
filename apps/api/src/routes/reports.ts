import { Hono } from 'hono';
import { z } from 'zod';
import { reportService } from '../services/reports/report.service';
import {
  reportConfig,
  type ReportEnvironment,
} from '../services/reports/storage.service';
import type { ReportExtractor } from '../ai/report-extraction/extractor';
import { AppError } from '../utils/errors';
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
    if (!c.req.header('Content-Type')?.toLowerCase().startsWith('multipart/form-data;'))
      throw new AppError(
        415,
        'INVALID_UPLOAD_TYPE',
        'Use multipart/form-data to upload a report.',
      );
    const form = await c.req.formData();
    const keys = [...form.keys()];
    if (
      keys.some((k) => !['file', 'dataClass', 'password'].includes(k)) ||
      keys.some((k) => form.getAll(k).length !== 1)
    )
      throw new AppError(
        400,
        'INVALID_UPLOAD',
        'Provide one file and a data classification.',
      );
    const file = form.get('file');
    if (!(file instanceof File))
      throw new AppError(400, 'FILE_REQUIRED', 'Choose a report file.');
    const dataClass = z.enum(['synthetic', 'real']).parse(form.get('dataClass'));
    if (file.size > reportConfig(c.env).maxBytes)
      throw new AppError(413, 'FILE_TOO_LARGE', 'This file exceeds the upload limit.');
    const password = z
      .string()
      .max(1024)
      .optional()
      .parse(form.get('password') ?? undefined);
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
    const { report, object } = await service(c).file(id.parse(c.req.param('id')));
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
