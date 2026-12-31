import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { Miniflare, convertV4MiniflareOptions } from 'miniflare';
import { migratePatientFixture } from './migrations';
import { APICallError } from 'ai';
import { repository } from '../src/repositories/health';
import { reportsRepository } from '../src/repositories/reports.repository';
import { reportService } from '../src/services/reports/report.service';
import { documentService } from '../src/services/documents/document.service';
import { consumeDocumentJobs } from '../src/services/documents/queue';
import type { DocumentJob } from '../src/services/documents/jobs';
import type { ReportEnvironment } from '../src/services/reports/storage.service';
import type { DocumentProcessor } from '../src/services/documents/processor';
import type { ReportExtractor } from '../src/ai/report-extraction/extractor';
import { inspectDocument } from '../src/services/documents/processor';
import { syntheticPdf, standardExtraction } from './report-fixtures';
import { syntheticPrescription } from './medical-fixture';
let mf: Miniflare,
  db: D1Database,
  bucket: R2Bucket,
  baseEnv: ReportEnvironment,
  user: string;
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
  user = crypto.randomUUID();
  await repository(db, user).ensureProfile('Synthetic Queue', 'UTC');
  baseEnv = { DB: db, REPORTS_BUCKET: bucket, REPORT_EXTRACTIONS_PER_MINUTE: '20' };
});
function queueEnv(send: (job: DocumentJob) => Promise<void> = async () => {}) {
  const sent: DocumentJob[] = [];
  const queue = {
    send: vi.fn(async (job: DocumentJob) => {
      sent.push(job);
      await send(job);
    }),
  };
  return {
    sent,
    queue,
    env: { ...baseEnv, DOCUMENT_JOBS: queue } as unknown as ReportEnvironment,
  };
}
function message(body: unknown, attempts = 1) {
  return {
    body,
    attempts,
    ack: vi.fn(),
    retry: vi.fn(),
  };
}
const extractor: ReportExtractor = async () => standardExtraction();
const processor: DocumentProcessor = {
  inspect: inspectDocument,
  classify: async () => ({
    documentType: 'prescription',
    additionalTypes: [],
    pages: [
      { type: 'prescription', from: 1, to: 1, evidence: 'Prescription date 2026-12-18' },
    ],
    evidence: 'Prescription',
    warnings: [],
    requiresClarification: false,
  }),
  prescription: async () => structuredClone(syntheticPrescription),
  laboratory: extractor,
};
async function uploadReport(env: ReportEnvironment) {
  const service = reportService(env, user, extractor);
  return (
    await service.upload(
      new File([Uint8Array.from(await syntheticPdf())], 'report.pdf', {
        type: 'application/pdf',
      }),
      'synthetic',
    )
  ).report;
}
describe('durable document extraction queue', () => {
  it('enqueues identifiers only, then completes a report extraction through the consumer', async () => {
    const { env, sent } = queueEnv();
    const report = await uploadReport(env);
    const completed = reportService(env, user, extractor);
    const started = await completed.extract(report.id, true);
    expect(started.status).toBe('processing');
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({
      kind: 'report_extraction',
      userId: user,
      reportId: report.id,
      token: expect.any(String),
    });
    expect(JSON.stringify(sent[0])).not.toMatch(/pdf|bytes|content|password/i);
    expect((await completed.get(report.id)).status).toBe('processing');
    const ack = vi.fn();
    const retry = vi.fn();
    await consumeDocumentJobs([{ body: sent[0], attempts: 1, ack, retry }], env, {
      reportExtractor: extractor,
    });
    expect(ack).toHaveBeenCalledTimes(1);
    expect(retry).not.toHaveBeenCalled();
    expect((await completed.get(report.id)).status).toBe('review_required');
    expect((await completed.extractions(report.id, 25, 1)).data).toHaveLength(1);
  });
  it('retries transient model failures with the same token-fenced job, then completes', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const { env, sent } = queueEnv();
      const report = await uploadReport(env);
      const target = reportService(env, user, extractor);
      await target.extract(report.id, true);
      const reportRepo = reportsRepository(db, user);
      expect(
        await reportRepo.renewExtractionLease(report.id, crypto.randomUUID(), 60000),
      ).toBe(false);
      expect(await reportRepo.renewExtractionLease(report.id, sent[0].token, 60000)).toBe(
        true,
      );
      let attempts = 0;
      const flaky: ReportExtractor = async (input) => {
        attempts++;
        if (attempts === 1)
          throw new APICallError({
            message: 'temporary outage',
            url: 'https://example.invalid',
            requestBodyValues: {},
            statusCode: 503,
          });
        return extractor(input);
      };
      const first = message(sent[0], 1);
      await consumeDocumentJobs([first], env, { reportExtractor: flaky });
      expect(first.retry).toHaveBeenCalledWith({ delaySeconds: 5 });
      expect(first.ack).not.toHaveBeenCalled();
      expect((await target.get(report.id)).status).toBe('processing');
      const second = message(sent[0], 2);
      await consumeDocumentJobs([second], env, { reportExtractor: flaky });
      expect(second.ack).toHaveBeenCalledTimes(1);
      expect(second.retry).not.toHaveBeenCalled();
      expect((await target.get(report.id)).status).toBe('review_required');
      expect(attempts).toBe(2);
    } finally {
      log.mockRestore();
    }
  });
  it('marks the attempt failed on the last permitted transient failure and does not retry', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const { env, sent } = queueEnv();
      const report = await uploadReport({ ...env, DOCUMENT_JOB_MAX_ATTEMPTS: '1' });
      const target = reportService(env, user, extractor);
      await target.extract(report.id, true);
      const failing: ReportExtractor = async () => {
        throw new APICallError({
          message: 'temporary outage',
          url: 'https://example.invalid',
          requestBodyValues: {},
          statusCode: 503,
        });
      };
      const current = message(sent[0], 1);
      await consumeDocumentJobs(
        [current],
        { ...env, DOCUMENT_JOB_MAX_ATTEMPTS: '1' },
        {
          reportExtractor: failing,
        },
      );
      expect(current.ack).toHaveBeenCalledTimes(1);
      expect(current.retry).not.toHaveBeenCalled();
      expect(await target.get(report.id)).toMatchObject({
        status: 'failed',
        errorCode: 'MODEL_UNAVAILABLE',
      });
    } finally {
      log.mockRestore();
    }
  });
  it('runs queued prescription extraction and preserves the previous report status', async () => {
    const { env, sent } = queueEnv();
    const docs = documentService(env, user, processor);
    const uploaded = await docs.upload(
      new File([Uint8Array.from(await syntheticPdf())], 'prescription.pdf', {
        type: 'application/pdf',
      }),
      'synthetic',
      'prescription',
    );
    const started = await docs.extract(uploaded.document.id, true);
    expect(started.prescriptionId).toBeNull();
    expect(started.document.reportStatus).toBe('processing');
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({
      kind: 'document_prescription',
      userId: user,
      documentId: uploaded.document.id,
      previousReportStatus: 'uploaded',
    });
    const current = message(sent[0], 1);
    await consumeDocumentJobs([current], env, { processor });
    expect(current.ack).toHaveBeenCalledTimes(1);
    const finished = await docs.get(uploaded.document.id);
    expect(finished.reportStatus).toBe('review_required');
    expect(finished.prescriptionId).toBeTruthy();
  });
  it('runs queued classification and preserves the prior report status', async () => {
    const { env, sent } = queueEnv();
    const docs = documentService(env, user, processor);
    const uploaded = await docs.upload(
      new File([Uint8Array.from(await syntheticPdf())], 'unknown.pdf', {
        type: 'application/pdf',
      }),
      'synthetic',
      'unknown',
    );
    const started = await docs.classify(uploaded.document.id, true);
    expect(started.document.reportStatus).toBe('processing');
    expect(sent[0]).toMatchObject({
      kind: 'document_classification',
      documentId: uploaded.document.id,
      previousReportStatus: 'uploaded',
    });
    const current = message(sent[0], 1);
    await consumeDocumentJobs([current], env, { processor });
    expect(current.ack).toHaveBeenCalledTimes(1);
    expect(await docs.get(uploaded.document.id)).toMatchObject({
      documentType: 'prescription',
      reportStatus: 'uploaded',
      classification: { documentType: 'prescription' },
    });
  });
  it('marks a queued extraction failed when the queue producer rejects the job', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const { env } = queueEnv(async () => {
        throw new Error('queue down');
      });
      const report = await uploadReport(env);
      const target = reportService(env, user, extractor);
      await expect(target.extract(report.id, true)).rejects.toMatchObject({
        code: 'EXTRACTION_QUEUE_FAILED',
      });
      expect(await target.get(report.id)).toMatchObject({
        status: 'failed',
        errorCode: 'EXTRACTION_QUEUE_FAILED',
      });
    } finally {
      log.mockRestore();
    }
  });
});

it.each(['laboratory', 'classification'] as const)(
  'rechecks data policy before queued %s processing',
  async (kind) => {
    const { env, sent } = queueEnv();
    const enabled = { ...env, REPORTS_REAL_DATA_ENABLED: 'true' };
    const service = reportService(enabled, user, extractor);
    const { report } = await service.upload(
      new File([Uint8Array.from(await syntheticPdf())], 'synthetic.pdf', {
        type: 'application/pdf',
      }),
      'real',
    );
    if (kind === 'laboratory') await service.extract(report.id, true);
    else await documentService(enabled, user, processor).classify(report.id, true);
    const job = message(sent[0]);
    const model = vi.fn(extractor);
    const classify = vi.fn(processor.classify);
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      await consumeDocumentJobs([job], env, {
        reportExtractor: model,
        processor: { ...processor, classify },
      });
      expect(job.ack).toHaveBeenCalledTimes(1);
      expect(job.retry).not.toHaveBeenCalled();
      expect(model).not.toHaveBeenCalled();
      expect(classify).not.toHaveBeenCalled();
      expect(await service.get(report.id)).toMatchObject({
        status: 'failed',
        errorCode: 'SYNTHETIC_ONLY',
      });
    } finally {
      log.mockRestore();
    }
  },
);

it('retains unexpected storage failures for queue redelivery or dead-letter handling', async () => {
  const job = message(
    {
      kind: 'report_extraction',
      userId: user,
      reportId: crypto.randomUUID(),
      token: crypto.randomUUID(),
    },
    5,
  );
  const broken = {
    ...baseEnv,
    DB: {
      prepare() {
        throw new Error('storage offline');
      },
    } as unknown as D1Database,
  };
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  try {
    await consumeDocumentJobs([job], broken, { reportExtractor: extractor });
    expect(job.ack).not.toHaveBeenCalled();
    expect(job.retry).toHaveBeenCalledWith({ delaySeconds: 60 });
    expect(JSON.stringify(log.mock.calls)).not.toContain('storage offline');
  } finally {
    log.mockRestore();
  }
});
