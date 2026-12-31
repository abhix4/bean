import { beforeAll, afterAll, beforeEach, describe, it, expect } from 'vitest';
import { Miniflare, convertV4MiniflareOptions } from 'miniflare';
import { migratePatientFixture } from './migrations';
import { Hono } from 'hono';
import { z } from 'zod';
import { repository } from '../src/repositories/health';
import { healthService, measurementWarnings } from '../src/services/health';
import { healthRoutes, type HealthEnv } from '../src/routes/health';
import { handleError } from '../src/utils/http';
import { calendarRange } from '../src/utils/dates';
import { kinds, schemas, type Profile } from '../../../packages/shared/src';
let mf: Miniflare, db: D1Database;
let a: ReturnType<typeof healthService>, b: ReturnType<typeof healthService>;
let alice: string, bob: string;
const instant = '2026-12-19T10:00:00+05:30';
const payloads = {
  fluids: { amountMl: 250, fluidType: 'Water', measuredAt: instant },
  urine: { measuredAt: instant },
  'blood-pressure': { systolic: 120, diastolic: 80, measuredAt: instant },
  labs: { marker: 'Creatinine', value: 1.2, unit: 'mg/dL', measuredAt: instant },
  logs: { description: 'Headache', measuredAt: instant },
};
beforeAll(async () => {
  mf = new Miniflare(
    convertV4MiniflareOptions({
      modules: true,
      script: 'export default {fetch(){return new Response("test")}}',
      d1Databases: ['DB'],
    }),
  );
  db = (await mf.getD1Database('DB')) as unknown as D1Database;
  await migratePatientFixture(db);
}, 30000);
afterAll(async () => {
  await mf?.dispose();
});
beforeEach(async () => {
  alice = crypto.randomUUID();
  bob = crypto.randomUUID();
  const ar = repository(db, alice),
    br = repository(db, bob);
  await ar.ensureProfile('Alice', 'Asia/Kolkata');
  await br.ensureProfile('Bob', 'UTC');
  a = healthService(ar);
  b = healthService(br);
});
function routes(user: string) {
  const app = new Hono<HealthEnv>();
  app.use('*', async (c, next) => {
    c.set('userId', user);
    await next();
  });
  app.onError(handleError);
  return app.route('/api', healthRoutes);
}
const request = (
  app: ReturnType<typeof routes>,
  path: string,
  method = 'GET',
  body?: unknown,
  key?: string,
) =>
  app.request(
    '/api/' + path,
    {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(key ? { 'Idempotency-Key': key } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    },
    { DB: db },
  );
describe('Phase 2 with real local D1', () => {
  it('keeps internal import and agent keys separate from manual measurement retries', async () => {
    const app = routes(alice);
    for (const key of [
      'report-import:' + crypto.randomUUID(),
      'agent:' + crypto.randomUUID() + ':labs:0',
    ]) {
      expect((await request(app, 'labs', 'POST', payloads.labs, key)).status).toBe(400);
    }
    expect(await a.labs.list()).toHaveLength(0);
  });
  it('provisions once, observes pending deletion and keeps account internals private', async () => {
    const userId = crypto.randomUUID();
    const repo = repository(db, userId);
    expect(await repo.ensureActiveProfile('First', 'UTC')).toEqual({
      deletionRequestedAt: null,
    });
    await db
      .prepare('UPDATE users SET deletion_requested_at=? WHERE id=?')
      .bind(instant, userId)
      .run();
    expect(await repo.ensureActiveProfile('Second', 'Asia/Kolkata')).toEqual({
      deletionRequestedAt: instant,
    });
    expect(await repo.profile()).toMatchObject({ name: 'First', timezone: 'UTC' });
    await a.bloodPressure.create(payloads['blood-pressure'], 'private-retry-key');
    const app = routes(alice);
    for (const path of [
      'profile',
      'summary/weekly?date=2026-12-19',
      'blood-pressure/analytics/summary',
    ]) {
      const response = await request(app, path);
      expect(response.status).toBe(200);
      const json = await response.text();
      expect(json).not.toContain(alice);
      expect(json).not.toContain('private-retry-key');
      expect(json).not.toMatch(
        /deletionRequestedAt|reportExtractCount|reportExtractWindow|idempotencyKey|userId/,
      );
    }
  });
  it('preserves concurrent edits instead of applying a stale partial update', async () => {
    const repo = repository(db, alice);
    const saved = await a.labs.create(payloads.labs, 'to-edit');
    const stale = healthService({
      ...repo,
      get: async (kind, id) => {
        const before = await repo.get(kind, id);
        await a.labs.update(id, { notes: 'Concurrent change' });
        return before;
      },
    });
    await expect(stale.labs.update(saved.id, { value: 2 })).rejects.toMatchObject({
      code: 'RECORD_CHANGED',
      status: 409,
    });
    expect(await a.labs.get(saved.id)).toMatchObject({
      notes: 'Concurrent change',
      value: payloads.labs.value,
    });
  });
  it('compares optional fields even when a retry omits a recorded value', async () => {
    await a.labs.create({ ...payloads.labs, specimenType: 'Serum' }, 'specimen');
    await expect(a.labs.create(payloads.labs, 'specimen')).rejects.toMatchObject({
      code: 'IDEMPOTENCY_CONFLICT',
    });
    await expect(
      a.fluids.create({ ...payloads.fluids, fluidType: ' ' }, 'missing'),
    ).rejects.toBeInstanceOf(z.ZodError);
  });
  it('ranks each marker and unit within the owner and date range, including unitless results', async () => {
    const unitless = await a.labs.create({ ...payloads.labs, unit: '' }, 'no-unit');
    await a.labs.create(payloads.labs, 'earliest');
    const later = await a.labs.create(
      { ...payloads.labs, value: 2, measuredAt: '2026-12-20T00:00:00Z' },
      'later',
    );
    await a.labs.create(
      { ...payloads.labs, value: 3, measuredAt: '2026-12-21T00:00:00Z' },
      'excluded',
    );
    await b.labs.create(
      { ...payloads.labs, value: 42, measuredAt: '2026-12-20T08:00:00Z' },
      'foreign',
    );
    const latest = await a.labs.latest({ to: '2026-12-21T00:00:00Z' });
    expect(latest.map((row) => row.id)).toEqual([later.id, unitless.id]);
    expect((await a.labs.latest({ unit: '' })).map((row) => row.id)).toEqual([
      unitless.id,
    ]);
    expect((await a.labs.page({ unit: '' })).meta.total).toBe(1);
    expect((await a.labs.page({})).meta.total).toBe(4);
    expect((await request(routes(alice), 'fluids?unit=')).status).toBe(400);
    expect(
      (await request(routes(alice), 'blood-pressure/analytics/summary?marker=BUN'))
        .status,
    ).toBe(400);
  });
  it('completes onboarding once per account and keeps setup choices through later profile edits', async () => {
    const app = routes(alice);
    const setup = {
      name: 'Alice Kidney',
      timezone: 'Asia/Kolkata',
      age: 45,
      gender: 'woman',
      ckdStage: '3a',
      country: 'India',
      dailyLabMarkers: ['eGFR', 'Creatinine'],
    };
    expect((await a.profiles.get()).onboardingCompletedAt).toBeNull();
    expect(
      (await request(app, 'profile/onboarding', 'POST', { ...setup, age: -1 })).status,
    ).toBe(400);
    const response = await request(app, 'profile/onboarding', 'POST', setup);
    expect(response.status).toBe(200);
    const { data: original } = (await response.json()) as { data: Profile };
    expect(original).toMatchObject(setup);
    expect(original.onboardingCompletedAt).toEqual(expect.any(String));
    const retry = await request(app, 'profile/onboarding', 'POST', {
      ...setup,
      name: 'Ignored retry',
    });
    expect((await retry.json()) as { data: Profile }).toMatchObject({ data: setup });
    expect(
      (await request(app, 'profile', 'PATCH', { onboardingCompletedAt: null })).status,
    ).toBe(400);
    await a.profiles.update({ preferredLanguage: 'Hindi' });
    expect(await a.profiles.get()).toMatchObject({
      ...setup,
      preferredLanguage: 'Hindi',
    });
    expect((await b.profiles.get()).onboardingCompletedAt).toBeNull();
  });
  it.each(kinds)('%s CRUD, UTC normalization and ownership', async (kind) => {
    const service = a.forKind(kind);
    const row = await service.create(payloads[kind], 'create');
    expect(row.measuredAt).toBe('2026-12-19T04:30:00.000Z');
    expect(row.createdAt).not.toBe(row.measuredAt);
    expect((await service.get(row.id)).id).toBe(row.id);
    expect((await service.page({})).meta.total).toBe(1);
    await expect(b.forKind(kind).get(row.id)).rejects.toMatchObject({ status: 404 });
    await expect(
      b.forKind(kind).update(row.id, { measuredAt: '2026-12-20T00:00:00Z' }),
    ).rejects.toMatchObject({ status: 404 });
    await expect(b.forKind(kind).remove(row.id)).rejects.toMatchObject({ status: 404 });
    expect((await b.forKind(kind).page({})).data).toEqual([]);
    const updated = await service.update(row.id, { measuredAt: '2026-12-20T00:00:00Z' });
    expect(updated.measuredAt).toBe('2026-12-20T00:00:00.000Z');
    await service.remove(row.id);
    await expect(service.get(row.id)).rejects.toMatchObject({ status: 404 });
  });
  it('supports concurrent idempotent retries and rejects key reuse with a different payload', async () => {
    const rows = await Promise.all([
      a.fluids.create(payloads.fluids, 'same'),
      a.fluids.create(payloads.fluids, 'same'),
    ]);
    expect(rows[0].id).toBe(rows[1].id);
    await expect(
      a.fluids.create({ ...payloads.fluids, amountMl: 300 }, 'same'),
    ).rejects.toMatchObject({ status: 409 });
    expect((await a.fluids.page({})).meta.total).toBe(1);
  });
  it('persists manual lab specimens and supports editing and clearing them', async () => {
    const input = { ...payloads.labs, specimenType: ' Serum ' };
    const saved = await a.labs.create(input, 'lab-with-specimen');
    expect(saved.specimenType).toBe('Serum');
    expect((await a.labs.page({})).data[0].specimenType).toBe('Serum');
    expect((await a.labs.create(input, 'lab-with-specimen')).id).toBe(saved.id);
    await expect(
      a.labs.create({ ...input, specimenType: 'Plasma' }, 'lab-with-specimen'),
    ).rejects.toMatchObject({ status: 409 });
    expect((await a.labs.update(saved.id, { notes: 'Verified' })).specimenType).toBe(
      'Serum',
    );
    expect((await a.labs.update(saved.id, { specimenType: 'Plasma' })).specimenType).toBe(
      'Plasma',
    );
    expect(
      (await a.labs.update(saved.id, { specimenType: null })).specimenType,
    ).toBeNull();
  });
  it('preserves unusual values with a warning, and rejects invalid values or unsupported units', async () => {
    const row = await a.bloodPressure.create(
      { ...payloads['blood-pressure'], systolic: 320 },
      'unusual',
    );
    expect(row.systolic).toBe(320);
    expect(measurementWarnings('blood-pressure', row)).not.toEqual([]);
    await expect(
      a.fluids.create({ ...payloads.fluids, amountMl: -1 }, 'bad'),
    ).rejects.toBeInstanceOf(z.ZodError);
    await expect(
      a.labs.create({ ...payloads.labs, unit: 'gallons' }, 'bad'),
    ).rejects.toBeInstanceOf(z.ZodError);
    expect(schemas.urine.parse(payloads.urine).volumeMl).toBeNull();
  });
  it('uses a local day with half-open boundaries, missing output and recorded zero', async () => {
    await a.fluids.create(
      { ...payloads.fluids, measuredAt: '2026-12-18T18:29:59Z' },
      'before',
    );
    await a.fluids.create(
      { ...payloads.fluids, measuredAt: '2026-12-18T18:30:00Z' },
      'start',
    );
    await a.fluids.create(
      { ...payloads.fluids, measuredAt: '2026-12-19T18:30:00Z' },
      'end',
    );
    await a.urine.create(payloads.urine, 'unknown');
    let summary = await a.summary(false, '2026-12-19');
    expect(summary.fluidTotal).toBe(250);
    expect(summary.urinationCount).toBe(1);
    expect(summary.urineOutput).toBeNull();
    await a.urine.create({ ...payloads.urine, volumeMl: 0 }, 'zero');
    summary = await a.summary(false, '2026-12-19');
    expect(summary.urineOutput).toBe(0);
    expect(summary.urineVolumeEntries).toBe(1);
  });
  it('calculates seven calendar days and descriptive BP averages', async () => {
    await a.fluids.create(
      { ...payloads.fluids, measuredAt: '2026-12-13T00:00:00Z' },
      'week-start',
    );
    await a.fluids.create(payloads.fluids, 'week-end');
    await a.fluids.create(
      { ...payloads.fluids, measuredAt: '2026-12-12T00:00:00Z' },
      'outside',
    );
    await a.bloodPressure.create(payloads['blood-pressure'], 'bp1');
    await a.bloodPressure.create(
      { ...payloads['blood-pressure'], systolic: 130, diastolic: 90 },
      'bp2',
    );
    const summary = await a.summary(true, '2026-12-19');
    expect(summary.days).toHaveLength(7);
    expect(summary.fluidTotal).toBe(500);
    expect(summary.bloodPressureAverage).toEqual({
      systolic: 125,
      diastolic: 85,
      count: 2,
      unit: 'mmHg',
    });
    expect(calendarRange('2026-03-08', 'America/New_York')).toMatchObject({
      from: '2026-03-08T05:00:00.000Z',
      to: '2026-03-09T04:00:00.000Z',
    });
    expect(calendarRange('2026-11-01', 'America/New_York')).toMatchObject({
      from: '2026-11-01T04:00:00.000Z',
      to: '2026-11-02T05:00:00.000Z',
    });
  });
  it('groups labs by original unit and returns chronological and latest values', async () => {
    await a.labs.create(payloads.labs, 'one');
    await a.labs.create(
      { ...payloads.labs, value: 1.3, measuredAt: '2026-12-20T00:00:00Z' },
      'two',
    );
    await a.labs.create({ ...payloads.labs, value: 100, unit: 'µmol/L' }, 'other-unit');
    const history = await a.labs.history({ marker: 'Creatinine' });
    expect(history).toHaveLength(2);
    expect(history.find((g) => g.unit === 'mg/dL')?.records.map((r) => r.value)).toEqual([
      1.2, 1.3,
    ]);
    expect(await a.labs.latest()).toHaveLength(2);
    await expect(a.labs.compare('Creatinine', 'mg/dL')).rejects.toMatchObject({
      code: 'INCOMPATIBLE_UNITS',
    });
    expect(await a.labs.compare('Creatinine', 'mg/dL', { unit: 'mg/dL' })).toHaveLength(
      2,
    );
  });
  it('returns meaningful empty summaries', async () => {
    const summary = await a.summary(false, '2026-12-19');
    expect(summary).toMatchObject({
      fluidTotal: null,
      fluidEntries: 0,
      urinationCount: null,
      urineOutput: null,
      latestBloodPressure: null,
      latestLabs: [],
      bloodPressureAverage: null,
    });
  });
  it('updates only the owned profile and deletes data with cascade', async () => {
    await a.profiles.update({ name: 'Changed', timezone: 'America/New_York' });
    expect((await b.profile()).name).toBe('Bob');
    await expect(a.profiles.update({ userId: bob })).rejects.toBeInstanceOf(z.ZodError);
    await a.fluids.create(payloads.fluids, 'one');
    await a.profiles.remove();
    expect(await a.fluids.list()).toEqual([]);
    expect((await b.profile()).name).toBe('Bob');
  });
  it('provides REST envelopes, pagination, filters, partial PATCH and status codes', async () => {
    const app = routes(alice);
    const created = await request(app, 'fluids', 'POST', payloads.fluids, 'request');
    expect(created.status).toBe(201);
    const { data } = (await created.json()) as { data: { id: string } };
    expect(created.headers.get('Location')).toBe('/api/fluids/' + data.id);
    await request(app, 'fluids', 'POST', { ...payloads.fluids, amountMl: 100 }, 'second');
    const first = await request(app, 'fluids?limit=1&page=1');
    const body = (await first.json()) as {
      data: unknown[];
      meta: { hasMore: boolean; total: number };
    };
    expect(body.data).toHaveLength(1);
    expect(body.meta).toMatchObject({ hasMore: true, total: 2 });
    expect((await request(app, 'fluids?from=2027-01-01T00:00:00Z')).status).toBe(200);
    expect(
      (await request(app, 'fluids?from=2027-01-01T00:00:00Z&to=2026-01-01T00:00:00Z'))
        .status,
    ).toBe(400);
    expect((await request(app, 'fluids?limit=101')).status).toBe(400);
    expect(
      (await request(app, 'fluids', 'POST', { ...payloads.fluids, userId: bob }, 'hack'))
        .status,
    ).toBe(400);
    expect(
      (await request(app, 'fluids/' + data.id, 'PATCH', { amountMl: 333 })).status,
    ).toBe(200);
    expect((await request(routes(bob), 'fluids/' + data.id)).status).toBe(404);
    expect((await request(app, 'fluids/' + data.id, 'DELETE')).status).toBe(200);
    expect((await request(app, 'fluids/' + data.id, 'DELETE')).status).toBe(404);
    expect((await request(app, 'summary/daily?date=2026-12-19')).status).toBe(200);
  });
  it.each(kinds)('REST CRUD is wired for %s', async (kind) => {
    const app = routes(alice);
    const res = await request(app, kind, 'POST', payloads[kind], 'rest-key');
    expect(res.status).toBe(201);
    const body = (await res.json()) as { data: { id: string } };
    const url = kind + '/' + body.data.id;
    expect((await request(app, url)).status).toBe(200);
    expect(
      (await request(app, url, 'PATCH', { measuredAt: '2026-12-20T00:00:00Z' })).status,
    ).toBe(200);
    expect((await request(app, url, 'PATCH', {})).status).toBe(400);
    expect((await request(app, url, 'DELETE')).status).toBe(200);
  });
  it('rejects malformed dates, IDs, JSON and profile ownership', async () => {
    const app = routes(alice);
    expect((await request(app, 'fluids?from=not-a-date')).status).toBe(400);
    expect((await request(app, 'summary/daily?date=2026-02-30')).status).toBe(400);
    expect((await request(app, 'fluids/bad%20id')).status).toBe(400);
    expect(
      (await request(app, 'profile', 'PATCH', { timezone: 'Not/AZone' })).status,
    ).toBe(400);
    expect((await request(app, 'profile', 'PATCH', { userId: bob })).status).toBe(400);
    const malformed = await app.request(
      '/api/fluids',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': 'json' },
        body: '{',
      },
      { DB: db },
    );
    expect(malformed.status).toBe(400);
  });
});
