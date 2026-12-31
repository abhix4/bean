import { beforeAll, afterAll, beforeEach, describe, it, expect, vi } from 'vitest';
import { Miniflare, convertV4MiniflareOptions } from 'miniflare';
import { migratePatientFixture } from './migrations';
import { Hono } from 'hono';
import { reportService } from '../src/services/reports/report.service';
import {
  validateReportFile,
  type ReportEnvironment,
} from '../src/services/reports/storage.service';
import { validateExtraction } from '../src/services/reports/validation.service';
import { reportsRepository } from '../src/repositories/reports.repository';
import { repository } from '../src/repositories/health';
import { healthService } from '../src/services/health';
import { createReportRoutes, type ReportsEnv } from '../src/routes/reports';
import { handleError } from '../src/utils/http';
import { createReportExtractor } from '../src/ai/report-extraction/extractor';
import { MockLanguageModelV2 } from 'ai/test';
import { passwordPdf } from './pdf-password-fixture';
import { PDFDocument as OriginalPdf } from 'pdf-lib';
import { tools } from '../src/agent/tools';
import { createContext } from '../src/agent/context';
import { toolResultSchema } from '../../../packages/shared/src/agent';
import { APICallError } from 'ai';
import {
  syntheticPdf,
  syntheticJpeg,
  tinyPng,
  standardExtraction,
  standardItem,
} from './report-fixtures';
import type { ReportExtractor } from '../src/ai/report-extraction/extractor';
let mf: Miniflare,
  db: D1Database,
  bucket: R2Bucket,
  alice: string,
  bob: string,
  env: ReportEnvironment;
let service: ReturnType<typeof reportService>, other: ReturnType<typeof reportService>;
const extractor: ReportExtractor = async () => standardExtraction();
beforeAll(async () => {
  mf = new Miniflare(
    convertV4MiniflareOptions({
      modules: true,
      script: 'export default {fetch(){return new Response("test")}}',
      d1Databases: ['DB'],
      r2Buckets: ['REPORTS_BUCKET'],
    }),
  );
  db = (await mf.getD1Database('DB')) as unknown as D1Database;
  bucket = (await mf.getR2Bucket('REPORTS_BUCKET')) as unknown as R2Bucket;
  await migratePatientFixture(db);
}, 30000);
afterAll(async () => {
  await mf?.dispose();
});
beforeEach(async () => {
  alice = crypto.randomUUID();
  bob = crypto.randomUUID();
  await repository(db, alice).ensureProfile('Synthetic Alice', 'Asia/Kolkata');
  await repository(db, bob).ensureProfile('Synthetic Bob', 'UTC');
  env = { DB: db, REPORTS_BUCKET: bucket };
  service = reportService(env, alice, extractor);
  other = reportService(env, bob, extractor);
});
const file = async (options: Parameters<typeof syntheticPdf>[0] = {}) =>
  new File([Uint8Array.from(await syntheticPdf(options))], '../../synthetic.pdf', {
    type: 'application/pdf',
  });
async function uploaded(target = service) {
  return (await target.upload(await file(), 'synthetic')).report;
}
async function reviewed(target = service) {
  const report = await uploaded(target);
  await target.extract(report.id, true);
  const rows = await target.extractions(report.id, 100, 1);
  const item = rows.data[0];
  await target.review(report.id, item.id, {
    revision: item.revision,
    reviewStatus: 'accepted',
  });
  return { report, item: (await target.extractions(report.id, 100, 1)).data[0] };
}
function routes(user: string) {
  const app = new Hono<ReportsEnv>();
  app.use('*', async (c, next) => {
    c.set('userId', user);
    await next();
  });
  app.onError(handleError);
  return app.route('/api', createReportRoutes(extractor));
}
function faulty<T extends object>(target: T, name: PropertyKey, replacement: unknown): T {
  return new Proxy(target, {
    get(obj, key) {
      if (key === name) return replacement;
      const value = Reflect.get(obj, key, obj);
      return typeof value === 'function' ? value.bind(obj) : value;
    },
  });
}
describe('V1.1 report pipeline with private local R2 and real D1', () => {
  it('uploads privately with a generated path, verified signature and duplicate detection', async () => {
    const f = await file();
    const first = await service.upload(f, 'synthetic'),
      second = await service.upload(f, 'synthetic');
    expect(second.duplicate).toBe(true);
    expect(second.report.id).toBe(first.report.id);
    expect(first.report.originalFilename).toBe('synthetic.pdf');
    const row = await reportsRepository(db, alice).get(first.report.id);
    expect(row.objectKey).not.toContain('synthetic.pdf');
    expect(row.fileHash).toHaveLength(64);
    expect(await bucket.head(row.objectKey)).not.toBeNull();
    expect(JSON.stringify(first.report)).not.toContain('objectKey');
  });
  it('validates PDF page counts, encryption, active content, corruption, MIME and sizes', async () => {
    expect(
      await validateReportFile(await syntheticPdf({ pages: 2 }), 'application/pdf', env),
    ).toMatchObject({ pageCount: 2 });
    await expect(
      validateReportFile(await syntheticPdf({ pages: 2 }), 'application/pdf', {
        ...env,
        REPORT_MAX_PAGES: '1',
      }),
    ).rejects.toMatchObject({ code: 'TOO_MANY_PAGES' });
    await expect(
      validateReportFile(await syntheticPdf({ encrypted: true }), 'application/pdf', env),
    ).rejects.toMatchObject({ code: 'CORRUPT_PDF' });
    await expect(
      validateReportFile(await syntheticPdf({ active: true }), 'application/pdf', env),
    ).rejects.toMatchObject({ code: 'ACTIVE_PDF' });
    await expect(
      validateReportFile(
        new TextEncoder().encode('%PDF-1.7 damaged %%EOF'),
        'application/pdf',
        env,
      ),
    ).rejects.toMatchObject({ code: 'CORRUPT_PDF' });
    await expect(
      validateReportFile(
        new TextEncoder().encode('not a report'),
        'application/pdf',
        env,
      ),
    ).rejects.toMatchObject({ status: 415 });
    await expect(
      validateReportFile(await syntheticPdf(), 'image/png', env),
    ).rejects.toMatchObject({ code: 'MIME_MISMATCH' });
    await expect(
      service.upload(
        new File([new Uint8Array(10 * 1024 * 1024 + 1)], 'huge.pdf', {
          type: 'application/pdf',
        }),
        'synthetic',
      ),
    ).rejects.toMatchObject({ status: 413 });
  });
  it('accepts actual JPEG/PNG image inputs and rejects corrupted images', async () => {
    const jpeg = syntheticJpeg();
    expect(await validateReportFile(jpeg, 'image/jpeg', env)).toMatchObject({
      pageCount: 1,
    });
    await expect(
      validateReportFile(jpeg.slice(0, -2), 'image/jpeg', env),
    ).rejects.toMatchObject({ code: 'CORRUPT_FILE' });
    const png = tinyPng();
    expect(await validateReportFile(png, 'image/png', env)).toMatchObject({
      mimeType: 'image/png',
    });
    const corrupt = png.slice();
    corrupt[30] ^= 1;
    await expect(validateReportFile(corrupt, 'image/png', env)).rejects.toMatchObject({
      code: 'CORRUPT_FILE',
    });
  });
  it('preserves encrypted originals and authenticates again for transient extraction without retaining passwords', async () => {
    const bytes = await passwordPdf('synthetic-user');
    const source = new File([Uint8Array.from(bytes)], 'synthetic-secured.pdf', {
      type: 'application/pdf',
    });
    const target = reportService(env, alice, async (input) => {
      const pdf = await OriginalPdf.load(input.bytes);
      expect(pdf.isEncrypted).toBe(false);
      return standardExtraction();
    });
    const { report } = await target.upload(source, 'synthetic', 'synthetic-user');
    expect(
      new Uint8Array(await (await target.file(report.id)).object.arrayBuffer()),
    ).toEqual(bytes);
    await expect(target.extract(report.id, true)).rejects.toMatchObject({
      code: 'PDF_PASSWORD_REQUIRED',
      status: 422,
    });
    await expect(
      target.extract(report.id, true, undefined, 'wrong'),
    ).rejects.toMatchObject({ code: 'PDF_PASSWORD_INCORRECT' });
    await target.extract(report.id, true, undefined, 'synthetic-user');
    expect((await target.get(report.id)).status).toBe('review_required');
    expect(
      JSON.stringify(await reportsRepository(db, alice).get(report.id)),
    ).not.toContain('synthetic-user');
    expect(await healthService(repository(db, alice)).labs.list()).toHaveLength(0);
  });
  it('requires consent and synthetic data by default', async () => {
    const report = await uploaded();
    await expect(service.extract(report.id, false)).rejects.toMatchObject({
      code: 'CONSENT_REQUIRED',
    });
    await expect(service.upload(await file(), 'real')).rejects.toMatchObject({
      code: 'SYNTHETIC_ONLY',
    });
  });
  it('never exposes unconfirmed drafts through laboratory services', async () => {
    const report = await uploaded();
    await service.extract(report.id, true);
    expect((await service.get(report.id)).status).toBe('review_required');
    const rows = await service.extractions(report.id, 100, 1);
    expect(rows.data[0].original).toMatchObject({
      rawValue: '1.4',
      originalUnit: 'mg/dL',
      specimenType: 'serum',
    });
    expect(await healthService(repository(db, alice)).labs.list()).toEqual([]);
    await expect(
      service.confirm(report.id, { extractionIds: [rows.data[0].id], confirm: true }),
    ).rejects.toMatchObject({ code: 'REVIEW_REQUIRED' });
  });
  it('preserves originals and correction history, then imports only explicitly confirmed results', async () => {
    const report = await uploaded();
    await service.extract(report.id, true);
    const original = (await service.extractions(report.id, 100, 1)).data[0];
    await service.review(report.id, original.id, {
      revision: 0,
      reviewStatus: 'pending',
      corrections: { rawValue: '1.5', numericValue: 1.5 },
    });
    const corrected = (await service.extractions(report.id, 100, 1)).data[0];
    expect(corrected.original.rawValue).toBe('1.4');
    expect(corrected.effective.numericValue).toBe(1.5);
    await service.review(report.id, original.id, {
      revision: 1,
      reviewStatus: 'accepted',
    });
    const saved = await service.confirm(report.id, {
      extractionIds: [original.id],
      confirm: true,
      acknowledgeWarnings: true,
    });
    expect(saved.saved[0].record).toMatchObject({
      value: 1.5,
      sourceType: 'report',
      reportId: report.id,
      specimenType: 'serum',
    });
    expect((await service.get(report.id)).status).toBe('completed');
    const stored = await reportsRepository(db, alice).item(report.id, original.id);
    expect(JSON.parse(stored.reviewHistory)).toHaveLength(2);
  });
  it('exposes only confirmed report provenance through the four existing laboratory and summary tools', async () => {
    const { report, item } = await reviewed();
    const health = healthService(repository(db, alice));
    const ctx = createContext(
      {
        userId: alice,
        timezone: 'Asia/Kolkata',
        conversationId: crypto.randomUUID(),
        requestId: crypto.randomUUID(),
        now: '2026-12-19T12:00:00Z',
        db,
        assertActive: async () => {},
      },
      'Show recorded labs',
    );
    const agent = tools(health, ctx),
      options = { toolCallId: 'synthetic-test', messages: [] };
    const before = await agent.getLabResults.execute!({}, options);
    expect(JSON.stringify(before)).not.toContain(report.id);
    await service.confirm(report.id, { extractionIds: [item.id], confirm: true });
    const results = await Promise.all([
      agent.getLabResults.execute!({}, options),
      agent.getLabResultHistory.execute!(
        { marker: 'Creatinine', limit: 20, page: 1 },
        options,
      ),
      agent.getDailyHealthSummary.execute!({ date: '2026-12-18' }, options),
      agent.getWeeklyHealthSummary.execute!({ date: '2026-12-19' }, options),
    ]);
    for (const result of results) {
      const safe = toolResultSchema.parse(result);
      expect(JSON.stringify(safe)).toContain(report.id);
      expect(JSON.stringify(safe)).toContain('"sourceType":"report"');
      expect(JSON.stringify(safe)).not.toContain('objectKey');
    }
  });
  it('reviews custom biomarkers explicitly and retrieves confirmed values by original units', async () => {
    const custom = {
      ...standardItem,
      biomarker: 'Uric acid',
      originalMarkerName: 'Uric acid',
      rawValue: '7',
      numericValue: 7,
      sourceExcerpt: 'Uric acid 7 mg/dL',
    };
    const target = reportService(env, alice, async () => standardExtraction([custom]));
    const { report, item } = await reviewed(target);
    const row = (await target.extractions(report.id, 100, 1)).data[0];
    expect(row.warnings).toContainEqual(
      expect.objectContaining({ code: 'CUSTOM_BIOMARKER', blocking: false }),
    );
    await expect(
      target.confirm(report.id, { extractionIds: [item.id], confirm: true }),
    ).rejects.toMatchObject({ code: 'WARNINGS_NOT_ACKNOWLEDGED' });
    await target.confirm(report.id, {
      extractionIds: [item.id],
      confirm: true,
      acknowledgeWarnings: true,
    });
    const health = healthService(repository(db, alice));
    await health.labs.create(
      {
        marker: 'Uric acid',
        value: 420,
        unit: 'µmol/L',
        measuredAt: '2026-12-19T00:00:00Z',
      },
      'custom-second-unit',
    );
    const history = await health.labs.history({ marker: 'Uric acid' });
    expect(history).toHaveLength(2);
    expect(
      (await health.labs.page({ marker: 'Uric acid', unit: 'mg/dL' })).data,
    ).toHaveLength(1);
    expect(
      await healthService(repository(db, bob)).labs.history({ marker: 'Uric acid' }),
    ).toHaveLength(0);
    const ctx = createContext(
      {
        userId: alice,
        timezone: 'UTC',
        conversationId: crypto.randomUUID(),
        requestId: crypto.randomUUID(),
        now: '2026-12-19T12:00:00Z',
        db,
        assertActive: async () => {},
      },
      'Show Uric acid results',
    );
    const result = toolResultSchema.parse(
      await tools(health, ctx).getLabResults.execute!(
        { marker: 'Uric acid' },
        { toolCallId: 'custom-read', messages: [] },
      ),
    );
    expect(result).toMatchObject({
      kind: 'labs',
      groups: expect.arrayContaining([
        expect.objectContaining({ marker: 'Uric acid', unit: 'mg/dL' }),
        expect.objectContaining({ marker: 'Uric acid', unit: 'µmol/L' }),
      ]),
    });
    const saved = (await health.labs.list())[0];
    await health.labs.update(saved.id, { value: 421 });
    await health.labs.remove(saved.id);
    expect(await health.labs.history({ marker: 'Uric acid' })).toHaveLength(1);
  });
  it('imports a panel-derived specimen and no reported unit through the existing lab pipeline', async () => {
    const target = reportService(env, alice, async () => ({
      ...standardExtraction([
        {
          ...standardItem,
          testId: 'urine-panel',
          biomarker: 'Urine pH',
          rawValue: '6',
          numericValue: 6,
          originalUnit: null,
          specimenType: null,
          measurementDate: null,
          sourceExcerpt: 'Urine pH 6',
        },
      ]),
      tests: [
        {
          id: 'urine-panel',
          name: 'Urinalysis',
          specimenType: 'urine',
          measurementDate: '2026-12-18',
          sourcePage: 1,
          sourceExcerpt: 'Urinalysis specimen: urine. Collected 2026-12-18',
        },
      ],
    }));
    const { report, item } = await reviewed(target);
    expect(item.original).toMatchObject({
      specimenType: 'urine',
      originalUnit: null,
      rowSpecimenType: null,
    });
    await target.confirm(report.id, {
      extractionIds: [item.id],
      confirm: true,
      acknowledgeWarnings: true,
    });
    const health = healthService(repository(db, alice));
    const labs = await health.labs.list();
    expect(labs).toHaveLength(1);
    expect(labs[0]).toMatchObject({
      marker: 'Urine pH',
      value: 6,
      unit: '',
      specimenType: 'urine',
    });
    expect((await health.labs.history({ marker: 'Urine pH', unit: '' }))[0].unit).toBe(
      '',
    );
    expect(
      (await target.extractions(report.id, 100, 1)).data[0].original.originalUnit,
    ).toBeNull();
  });
  it('deduplicates confirmation and preserves a user-deleted imported measurement as deleted', async () => {
    const { report, item } = await reviewed();
    const body = { extractionIds: [item.id], confirm: true };
    const first = await service.confirm(report.id, body),
      second = await service.confirm(report.id, body);
    expect(second.saved[0].record?.id).toBe(first.saved[0].record?.id);
    const labs = healthService(repository(db, alice)).labs;
    expect(await labs.list()).toHaveLength(1);
    await labs.remove(first.saved[0].record!.id);
    const retry = await service.confirm(report.id, body);
    expect(retry.saved[0]).toMatchObject({ alreadyConfirmed: true, deleted: true });
    expect(await labs.list()).toHaveLength(0);
  });
  it('rejects a stale claim after a different extraction finished', async () => {
    const report = await uploaded();
    const repo = reportsRepository(db, alice);
    const snapshot = await repo.get(report.id);
    await service.extract(report.id, true);
    await expect(
      repo.claimExtraction(
        report.id,
        'stale',
        60000,
        'synthetic-model',
        'v1',
        5,
        'classification',
        snapshot,
      ),
    ).rejects.toMatchObject({ code: 'EXTRACTION_CONFLICT' });
    expect((await repo.get(report.id)).status).toBe('review_required');
  });
  it('blocks concurrent extraction and recovers interrupted processing', async () => {
    const report = await uploaded(),
      repo = reportsRepository(db, alice);
    await repo.claimExtraction(report.id, 'active', 60000, 'synthetic-model', 'v1', 5);
    await expect(service.extract(report.id, true)).rejects.toMatchObject({
      code: 'EXTRACTION_CONFLICT',
    });
    await db
      .prepare(
        'UPDATE medical_reports SET lease_expires_at = ? WHERE id = ? AND user_id = ?',
      )
      .bind('2000-01-01T00:00:00Z', report.id, alice)
      .run();
    expect((await service.get(report.id)).errorCode).toBe('PROCESSING_INTERRUPTED');
    await service.extract(report.id, true);
    expect((await service.get(report.id)).status).toBe('review_required');
  });
  it('retains extraction history on a new run and blocks re-extraction after confirmation', async () => {
    const report = await uploaded();
    await service.extract(report.id, true);
    const first = (await service.extractions(report.id, 100, 1)).data[0];
    await service.extract(report.id, true);
    expect((await service.extractions(report.id, 100, 1, true)).data).toHaveLength(2);
    await expect(
      service.review(report.id, first.id, { revision: 0, reviewStatus: 'accepted' }),
    ).rejects.toMatchObject({ code: 'ITEM_LOCKED' });
    const current = (await service.extractions(report.id, 100, 1)).data[0];
    await service.review(report.id, current.id, {
      revision: 0,
      reviewStatus: 'accepted',
    });
    await service.confirm(report.id, { extractionIds: [current.id], confirm: true });
    await expect(service.extract(report.id, true)).rejects.toMatchObject({
      code: 'EXTRACTION_CONFLICT',
    });
  });
  it('enforces extraction rate limits in D1', async () => {
    const target = reportService(
      { ...env, REPORT_EXTRACTIONS_PER_MINUTE: '1' },
      alice,
      extractor,
    );
    const report = await uploaded(target);
    await target.extract(report.id, true);
    await expect(target.extract(report.id, true)).rejects.toMatchObject({
      status: 429,
      code: 'EXTRACTION_RATE_LIMIT',
    });
  });
  it('marks timeouts, provider quota and invalid output as failures without adding labs', async () => {
    for (const [kind, extract] of [
      [
        'timeout',
        async ({ signal }: Parameters<ReportExtractor>[0]) =>
          new Promise<never>((_, reject) =>
            signal.addEventListener('abort', () => reject(Error('stopped'))),
          ),
      ],
      ['invalid', async () => ({ bad: 'output' })],
      [
        'quota',
        async () => {
          throw new APICallError({
            message: 'private provider details',
            url: 'https://example.invalid',
            requestBodyValues: {},
            statusCode: 429,
          });
        },
      ],
    ] as const) {
      const user = crypto.randomUUID();
      await repository(db, user).ensureProfile();
      const target = reportService(
        { ...env, REPORT_TIMEOUT_MS: '1000' },
        user,
        extract as ReportExtractor,
      );
      const report = await uploaded(target);
      await expect(target.extract(report.id, true)).rejects.toMatchObject({
        code:
          kind === 'timeout'
            ? 'EXTRACTION_TIMEOUT'
            : kind === 'invalid'
              ? 'INVALID_EXTRACTION'
              : 'MODEL_RATE_LIMIT',
      });
      expect((await target.get(report.id)).status).toBe('failed');
      expect(await healthService(repository(db, user)).labs.list()).toEqual([]);
    }
  }, 10000);
  it.each([
    [503, 'MODEL_UNAVAILABLE'],
    [401, 'MODEL_AUTH_ERROR'],
  ] as const)(
    'retains actionable provider failure %s without adding laboratory records',
    async (statusCode, code) => {
      const log = vi.spyOn(console, 'error').mockImplementation(() => {});
      try {
        const target = reportService(env, alice, async () => {
          throw new APICallError({
            message: 'private patient data and provider key',
            url: 'https://example.invalid',
            requestBodyValues: {},
            statusCode,
          });
        });
        const report = await uploaded(target);
        await expect(target.extract(report.id, true)).rejects.toMatchObject({
          status: 503,
          code,
          referenceId: expect.any(String),
        });
        expect(await target.get(report.id)).toMatchObject({
          status: 'failed',
          errorCode: code,
        });
        expect(await healthService(repository(db, alice)).labs.list()).toEqual([]);
        expect(JSON.stringify(log.mock.calls)).not.toMatch(
          /private|patient data|provider key/,
        );
      } finally {
        log.mockRestore();
      }
    },
  );
  it('compensates R2 put failure and retains recovery metadata', async () => {
    const target = reportService(
      {
        ...env,
        REPORTS_BUCKET: faulty(bucket, 'put', async () => {
          throw Error('storage unavailable');
        }),
      },
      alice,
      extractor,
    );
    await expect(target.upload(await file(), 'synthetic')).rejects.toMatchObject({
      code: 'UPLOAD_FAILED',
    });
    const reports = await service.list(10, 1);
    expect(reports.data[0]).toMatchObject({ status: 'failed', storageState: 'pending' });
    const row = await reportsRepository(db, alice).get(reports.data[0].id);
    expect(await bucket.head(row.objectKey)).toBeNull();
    const repaired = await service.upload(await file(), 'synthetic');
    expect(repaired.report.storageState).toBe('stored');
  });
  it('prevents an expired upload attempt from deleting a successfully repaired object', async () => {
    let release!: () => void, started!: () => void;
    const pending = new Promise<void>((resolve) => {
      release = resolve;
    });
    const began = new Promise<void>((resolve) => {
      started = resolve;
    });
    const target = reportService(
      {
        ...env,
        REPORTS_BUCKET: faulty(bucket, 'put', async (key: string, bytes: Uint8Array) => {
          started();
          await pending;
          return bucket.put(key, bytes);
        }),
      },
      alice,
      extractor,
    );
    const first = target.upload(await file(), 'synthetic');
    await began;
    const report = (await service.list(10, 1)).data[0];
    await db
      .prepare('UPDATE medical_reports SET lease_expires_at=? WHERE id=? AND user_id=?')
      .bind('2000-01-01T00:00:00.000Z', report.id, alice)
      .run();
    const repaired = await service.upload(await file(), 'synthetic');
    release();
    await expect(first).rejects.toMatchObject({ code: 'UPLOAD_FAILED' });
    expect((await service.get(report.id)).storageState).toBe('stored');
    expect((await service.file(repaired.report.id)).object.size).toBeGreaterThan(0);
  });
  it('does not write an R2 object when D1 reservation fails', async () => {
    const broken = faulty(db, 'prepare', (query: string) => {
      if (query.toLowerCase().includes('insert into medical_reports'))
        throw Error('synthetic persistence failure');
      return db.prepare(query);
    });
    const put = vi.fn(bucket.put.bind(bucket));
    const target = reportService(
      { ...env, DB: broken, REPORTS_BUCKET: faulty(bucket, 'put', put) },
      alice,
      extractor,
    );
    await expect(target.upload(await file(), 'synthetic')).rejects.toThrow();
    expect(put).not.toHaveBeenCalled();
  });
  it('cleans R2 after metadata finalization fails, retaining failed cleanup for retry', async () => {
    let fail = true;
    const broken = faulty(db, 'prepare', (query: string) => {
      if (
        fail &&
        query.includes('update "medical_reports"') &&
        query.includes('"storage_state"')
      ) {
        fail = false;
        throw Error('synthetic finalize failure');
      }
      return db.prepare(query);
    });
    const target = reportService(
      {
        ...env,
        DB: broken,
        REPORTS_BUCKET: faulty(bucket, 'delete', async () => {
          throw Error('synthetic delete failure');
        }),
      },
      alice,
      extractor,
    );
    await expect(target.upload(await file(), 'synthetic')).rejects.toMatchObject({
      code: 'CLEANUP_REQUIRED',
    });
    const report = (await service.list(10, 1)).data[0];
    expect(report.storageState).toBe('cleanup_required');
    await service.remove(report.id, 'keep');
    await expect(service.get(report.id)).rejects.toMatchObject({ status: 404 });
  });
  it('rolls back a lab insert if its extraction-link update fails, then retries safely', async () => {
    const { report, item } = await reviewed();
    await db.exec(
      "CREATE TRIGGER fail_report_link BEFORE UPDATE OF confirmed_lab_result_id ON report_extractions BEGIN SELECT RAISE(ABORT,'synthetic_failure'); END;",
    );
    try {
      await expect(
        service.confirm(report.id, { extractionIds: [item.id], confirm: true }),
      ).rejects.toThrow();
      expect(await healthService(repository(db, alice)).labs.list()).toHaveLength(0);
    } finally {
      await db.exec('DROP TRIGGER fail_report_link;');
    }
    await service.confirm(report.id, { extractionIds: [item.id], confirm: true });
    expect(await healthService(repository(db, alice)).labs.list()).toHaveLength(1);
  });
  it('keeps or removes imported measurements according to deletion choice', async () => {
    const { report, item } = await reviewed();
    const saved = await service.confirm(report.id, {
      extractionIds: [item.id],
      confirm: true,
    });
    const key = (await reportsRepository(db, alice).get(report.id)).objectKey;
    await service.remove(report.id, 'keep');
    expect(await bucket.head(key)).toBeNull();
    const lab = await healthService(repository(db, alice)).labs.get(
      saved.saved[0].record!.id,
    );
    expect(lab).toMatchObject({
      sourceType: 'report',
      reportId: null,
      reportExtractionId: null,
    });
    const { report: second, item: next } = await reviewed();
    await service.confirm(second.id, { extractionIds: [next.id], confirm: true });
    await service.remove(second.id, 'delete');
    expect(await healthService(repository(db, alice)).labs.list()).toHaveLength(1);
  });
  it('retains deletion intent on R2 failure and retries without losing metadata', async () => {
    const report = await uploaded();
    const broken = reportService(
      {
        ...env,
        REPORTS_BUCKET: faulty(bucket, 'delete', async () => {
          throw Error('temporary');
        }),
      },
      alice,
      extractor,
    );
    await expect(broken.remove(report.id, 'keep')).rejects.toMatchObject({
      code: 'DELETION_FAILED',
    });
    expect((await service.get(report.id)).storageState).toBe('deleting');
    await expect(service.remove(report.id, 'delete')).rejects.toMatchObject({
      code: 'DELETION_MODE_CONFLICT',
    });
    await service.remove(report.id, 'keep');
    await expect(service.get(report.id)).rejects.toMatchObject({ status: 404 });
  });
  it('deletes account objects, drafts and health records, recovering from storage failure', async () => {
    const { report, item } = await reviewed();
    await service.confirm(report.id, { extractionIds: [item.id], confirm: true });
    const key = (await reportsRepository(db, alice).get(report.id)).objectKey;
    const broken = reportService(
      {
        ...env,
        REPORTS_BUCKET: faulty(bucket, 'delete', async () => {
          throw Error('temporary');
        }),
      },
      alice,
      extractor,
    );
    await expect(broken.deleteAccount()).rejects.toMatchObject({
      code: 'DELETION_FAILED',
    });
    await expect(service.upload(await file(), 'synthetic')).rejects.toMatchObject({
      code: 'ACCOUNT_DELETING',
    });
    await service.deleteAccount();
    expect(await bucket.head(key)).toBeNull();
    expect(await healthService(repository(db, alice)).labs.list()).toHaveLength(0);
    expect((await repository(db, bob).profile()).name).toBe('Synthetic Bob');
  });
  it('blocks every cross-account report operation and serves private original bytes', async () => {
    const report = await uploaded();
    const before = await service.file(report.id);
    expect(before.object.size).toBe(report.sizeBytes);
    await expect(other.get(report.id)).rejects.toMatchObject({ status: 404 });
    await expect(other.file(report.id)).rejects.toMatchObject({ status: 404 });
    await expect(other.extract(report.id, true)).rejects.toMatchObject({ status: 404 });
    await expect(
      other.confirm(report.id, { extractionIds: [], confirm: true }),
    ).rejects.toMatchObject({ status: 404 });
    await expect(other.remove(report.id, 'keep')).rejects.toMatchObject({ status: 404 });
    const app = routes(alice);
    const response = await app.request('/api/reports/' + report.id + '/file', {}, env);
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
    expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(response.headers.get('Content-Disposition')).toContain('attachment;');
    expect(await response.arrayBuffer()).toHaveProperty('byteLength', report.sizeBytes);
  });
  it('implements multipart API envelopes, pagination, review and confirmation validation', async () => {
    const app = routes(alice),
      form = new FormData();
    form.set('file', await file());
    form.set('dataClass', 'synthetic');
    const upload = await app.request('/api/reports', { method: 'POST', body: form }, env);
    expect(upload.status).toBe(201);
    const body = (await upload.json()) as { data: { id: string } };
    expect((await app.request('/api/reports?limit=101', {}, env)).status).toBe(400);
    expect(
      (
        await app.request(
          '/api/reports/' + body.data.id + '/extract',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ consent: false }),
          },
          env,
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await app.request(
          '/api/reports/' + body.data.id + '/confirm',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ confirm: false, extractionIds: [] }),
          },
          env,
        )
      ).status,
    ).toBe(400);
  });
  it('sends original document bytes directly to structured extraction without OCR', async () => {
    const output = standardExtraction();
    const model = new MockLanguageModelV2({
      doGenerate: {
        content: [{ type: 'text', text: JSON.stringify(output) }],
        finishReason: 'stop',
        usage: { inputTokens: 10, outputTokens: 10, totalTokens: 20 },
        warnings: [],
      },
    });
    const fetch = vi.spyOn(globalThis, 'fetch');
    try {
      const bytes = await syntheticPdf();
      const extracted = await createReportExtractor(
        { ...env, OCR_SERVICE_URL: 'http://localhost:8790', OCR_SERVICE_TOKEN: 'test' },
        model,
      )({
        bytes,
        mimeType: 'application/pdf',
        signal: new AbortController().signal,
        pageCount: 1,
      });
      expect(extracted.items[0].numericValue).toBe(1.4);
      const prompt = JSON.stringify(model.doGenerateCalls[0].prompt);
      expect(prompt).toContain('The attachment contains 1 original document page');
      expect(prompt).toContain('"type":"file"');
      expect(prompt).toContain('"mediaType":"application/pdf"');
      expect(prompt).not.toContain('/ocr');
      expect(fetch).not.toHaveBeenCalled();
    } finally {
      fetch.mockRestore();
    }
  });
});
describe('deterministic report validation', () => {
  it.each([
    [{ originalUnit: null }, 'NO_UNIT_REPORTED'],
    [{ measurementDate: null }, 'MISSING_MEASUREMENT_DATE'],
    [{ biomarker: 'Uric acid' }, 'CUSTOM_BIOMARKER'],
    [{ specimenType: 'urine' }, 'SPECIMEN_MISMATCH'],
    [{ specimenType: null }, 'AMBIGUOUS_SPECIMEN'],
    [{ rawValue: '<5', numericValue: 5 }, 'QUALIFIED_RESULT'],
    [{ numericValue: 14 }, 'CONFLICTING_VALUE'],
    [{ sourceExcerpt: null }, 'MISSING_SOURCE_EVIDENCE'],
    [{ measurementDate: '2026-02-30' }, 'INVALID_DATE'],
    [{ originalUnit: 'gallons' }, 'UNSUPPORTED_UNIT'],
  ] as const)('flags %s as %s', (changes, code) => {
    const item = { ...standardItem, ...changes };
    expect(validateExtraction(item, item, 1).some((w) => w.code === code)).toBe(true);
  });
  it('never repairs a qualified original into an exact record', () => {
    expect(
      validateExtraction(
        { ...standardItem, rawValue: '5', numericValue: 5 },
        { ...standardItem, rawValue: '<5', numericValue: null },
        1,
      ).some((w) => w.code === 'QUALIFIED_RESULT' && w.blocking),
    ).toBe(true);
  });
  it('flags duplicates and conflicting values without silently dropping rows', () => {
    const a = { ...standardItem },
      b = { ...standardItem },
      c = { ...standardItem, rawValue: '1.5', numericValue: 1.5 };
    expect(validateExtraction(a, a, 1, [a, b, c]).map((w) => w.code)).toEqual(
      expect.arrayContaining(['DUPLICATE_MEASUREMENT', 'CONFLICTING_MEASUREMENTS']),
    );
  });
});

it('keeps cross-page warnings within their extraction run', async () => {
  const target = reportService(env, alice, async () =>
    standardExtraction([{ ...standardItem }, { ...standardItem }]),
  );
  const report = await uploaded(target);
  await target.extract(report.id, true);
  await service.extract(report.id, true);
  const first = await target.extractions(report.id, 2, 1, true);
  expect(first.meta).toMatchObject({ total: 3, hasMore: true });
  expect(first.data.map((row) => row.runVersion)).toEqual([2, 1]);
  expect(first.data[0].warnings.map((w) => w.code)).not.toContain(
    'DUPLICATE_MEASUREMENT',
  );
  expect(first.data[1].warnings.map((w) => w.code)).toContain('DUPLICATE_MEASUREMENT');
  const second = await target.extractions(report.id, 2, 2, true);
  expect(second.data).toHaveLength(1);
  expect(second.data[0].id).not.toBe(first.data[1].id);
  expect(second.data[0].warnings.map((w) => w.code)).toContain('DUPLICATE_MEASUREMENT');
  expect((await target.extractions(report.id, 2, 3, true)).data).toEqual([]);
});

it('rejects conflicting classifications on identical bytes', async () => {
  const source = await file();
  await service.upload(source, 'synthetic');
  const enabled = reportService(
    { ...env, REPORTS_REAL_DATA_ENABLED: 'true' },
    alice,
    extractor,
  );
  await expect(enabled.upload(source, 'real')).rejects.toMatchObject({
    code: 'DATA_CLASS_CONFLICT',
  });
});

it('commits the document type with the report and leaves it alone on duplicate uploads', async () => {
  const source = await file();
  const { report } = await service.upload(source, 'synthetic', undefined, 'prescription');
  const duplicate = await service.upload(source, 'synthetic');
  expect(duplicate.duplicate).toBe(true);
  const row = await db
    .prepare(
      'SELECT user_id,document_type,type_confirmed FROM medical_documents WHERE id=?',
    )
    .bind(report.id)
    .first();
  expect(row).toEqual({
    user_id: alice,
    document_type: 'prescription',
    type_confirmed: 1,
  });
  expect((await service.list(10, 1)).meta.total).toBe(0);
});

it('rejects duplicate fields, malformed multipart and extraneous document fields', async () => {
  const app = routes(alice);
  const bad = await app.request(
    '/api/reports',
    {
      method: 'POST',
      headers: { 'Content-Type': 'multipart/form-data; boundary=absent' },
      body: 'invalid',
    },
    env,
  );
  expect(bad.status).toBe(400);
  for (const key of ['password', 'documentType']) {
    const form = new FormData();
    form.set('file', await file());
    form.set('dataClass', 'synthetic');
    form.set('password', 'private');
    form.append(key, 'private');
    const response = await app.request(
      '/api/reports',
      { method: 'POST', body: form },
      env,
    );
    expect(response.status).toBe(400);
    expect(await response.text()).not.toContain('private');
  }
});

it('rolls back the whole selection if the second link fails and preserves retry order', async () => {
  const target = reportService(env, alice, async () =>
    standardExtraction([
      { ...standardItem },
      { ...standardItem, biomarker: 'Verified marker' },
    ]),
  );
  const report = await uploaded(target);
  await target.extract(report.id, true);
  const rows = (await target.extractions(report.id, 10, 1)).data;
  for (const row of rows)
    await target.review(report.id, row.id, { revision: 0, reviewStatus: 'accepted' });
  const body = {
    extractionIds: rows.map((row) => row.id).reverse(),
    confirm: true,
    acknowledgeWarnings: true,
  };
  await db.exec(
    "CREATE TRIGGER fail_second_link BEFORE UPDATE OF confirmed_lab_result_id ON report_extractions WHEN OLD.item_index=1 BEGIN SELECT RAISE(ABORT,'synthetic_failure'); END;",
  );
  try {
    await expect(target.confirm(report.id, body)).rejects.toThrow();
    expect(await healthService(repository(db, alice)).labs.list()).toHaveLength(0);
    expect(
      (await target.extractions(report.id, 10, 1)).data.map(
        (row) => row.confirmedLabResultId,
      ),
    ).toEqual([null, null]);
  } finally {
    await db.exec('DROP TRIGGER fail_second_link;');
  }
  const confirmed = await target.confirm(report.id, body);
  expect(confirmed.completed).toBe(true);
  expect(confirmed.saved.map((row) => row.record?.marker)).toEqual([
    'Verified marker',
    'Creatinine',
  ]);
  expect(
    (await target.confirm(report.id, body)).saved.every((row) => row.alreadyConfirmed),
  ).toBe(true);
  expect(await healthService(repository(db, alice)).labs.list()).toHaveLength(2);
});
