import { reportService } from '../services/reports/report.service';
import type { ReportEnvironment } from '../services/reports/storage.service';
import { Hono } from 'hono';
import { z } from 'zod';
import { kinds, historyQuery, resourceId } from '../../../../packages/shared/src';
import { repository } from '../repositories/health';
import { healthService, publicRecord, measurementWarnings } from '../services/health';
import { AppError } from '../utils/errors';
export type HealthEnv = { Bindings: ReportEnvironment; Variables: { userId: string } };
export const healthRoutes = new Hono<HealthEnv>();
const service = (c: { env: { DB: D1Database }; get: (key: 'userId') => string }) =>
  healthService(repository(c.env.DB, c.get('userId')));
healthRoutes.get('/profile', async (c) =>
  c.json({ data: await service(c).profiles.get() }),
);
healthRoutes.patch('/profile', async (c) =>
  c.json({ data: await service(c).profiles.update(await c.req.json()) }),
);
healthRoutes.post('/profile/onboarding', async (c) =>
  c.json({ data: await service(c).profiles.completeOnboarding(await c.req.json()) }),
);
healthRoutes.delete('/profile', async (c) => {
  await reportService(c.env, c.get('userId')).deleteAccount();
  return c.json({ data: { deleted: true } });
});
for (const kind of kinds) {
  healthRoutes.get('/' + kind, async (c) =>
    c.json(await service(c).forKind(kind).page(c.req.query())),
  );
  healthRoutes.post('/' + kind, async (c) => {
    const key = z
      .string()
      .min(1)
      .max(200)
      .refine(
        (value) => !/^(agent|report-import):/.test(value),
        'Reserved idempotency key.',
      )
      .parse(c.req.header('Idempotency-Key'));
    const row = await service(c)
      .forKind(kind)
      .create(await c.req.json(), key);
    c.header('Location', '/api/' + kind + '/' + row.id);
    return c.json(
      { data: publicRecord(row), warnings: measurementWarnings(kind, row) },
      201,
    );
  });
  healthRoutes.get('/' + kind + '/:id', async (c) =>
    c.json({
      data: publicRecord(
        await service(c)
          .forKind(kind)
          .get(resourceId.parse(c.req.param('id'))),
      ),
    }),
  );
  healthRoutes.patch('/' + kind + '/:id', async (c) => {
    const row = await service(c)
      .forKind(kind)
      .update(resourceId.parse(c.req.param('id')), await c.req.json());
    return c.json({ data: publicRecord(row), warnings: measurementWarnings(kind, row) });
  });
  healthRoutes.delete('/' + kind + '/:id', async (c) =>
    c.json({
      data: await service(c)
        .forKind(kind)
        .remove(resourceId.parse(c.req.param('id'))),
    }),
  );
}
for (const period of ['daily', 'weekly'] as const)
  healthRoutes.get('/summary/' + period, async (c) => {
    const q = z.object({ date: z.iso.date().optional() }).strict().parse(c.req.query());
    return c.json({ data: await service(c).summary(period === 'weekly', q.date) });
  });
healthRoutes.get('/blood-pressure/analytics/summary', async (c) => {
  const q = historyQuery.parse(c.req.query());
  if (q.marker || q.unit !== undefined)
    throw new AppError(
      400,
      'INVALID_FILTER',
      'Biomarker and unit filters apply to labs only',
    );
  const s = service(c).bloodPressure;
  const [latest, average] = await Promise.all([s.latest(q), s.average(q)]);
  return c.json({
    data: { latest: latest ? publicRecord(latest) : null, average },
  });
});
healthRoutes.get('/labs/analytics/history', async (c) => {
  const q = historyQuery.parse(c.req.query());
  if (!q.marker) throw new AppError(400, 'MARKER_REQUIRED', 'Select a biomarker');
  return c.json({ data: await service(c).labs.history(q) });
});
healthRoutes.get('/labs/analytics/latest', async (c) =>
  c.json({ data: await service(c).labs.latest(historyQuery.parse(c.req.query())) }),
);
