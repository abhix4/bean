import { beforeAll, afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { Miniflare, convertV4MiniflareOptions } from 'miniflare';
import { migratePatientFixture } from './migrations';
import { Hono } from 'hono';
import { repository } from '../src/repositories/health';
import { reportsRepository } from '../src/repositories/reports.repository';
import { reportService } from '../src/services/reports/report.service';
import { documentService } from '../src/services/documents/document.service';
import { medicalService } from '../src/services/documents/medical.service';
import {
  inspectDocument,
  type DocumentProcessor,
} from '../src/services/documents/processor';
import { createMedicalRoutes } from '../src/routes/medical';
import type { ReportsEnv } from '../src/routes/reports';
import type { ReportEnvironment } from '../src/services/reports/storage.service';
import { handleError } from '../src/utils/http';
import { syntheticPdf, tinyPng, standardExtraction } from './report-fixtures';
import { syntheticPrescription, syntheticMedication } from './medical-fixture';
import { validateSchedule } from '../src/services/documents/validation';
import { tools } from '../src/agent/tools';
import { healthService } from '../src/services/health';
import { createContext } from '../src/agent/context';
let mf: Miniflare,
  db: D1Database,
  bucket: R2Bucket,
  env: ReportEnvironment,
  user: string,
  other: string;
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
  laboratory: async () => standardExtraction(),
};
let docs: ReturnType<typeof documentService>, medical: ReturnType<typeof medicalService>;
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
  other = crypto.randomUUID();
  await repository(db, user).ensureProfile('Synthetic A', 'Asia/Kolkata');
  await repository(db, other).ensureProfile('Synthetic B', 'UTC');
  env = { DB: db, REPORTS_BUCKET: bucket, REPORT_EXTRACTIONS_PER_MINUTE: '20' };
  docs = documentService(env, user, processor);
  medical = medicalService(db, user);
});
async function upload(
  type: 'unknown' | 'prescription' | 'laboratory_report' = 'prescription',
) {
  return (
    await docs.upload(
      new File([Uint8Array.from(await syntheticPdf())], 'prescription.pdf', {
        type: 'application/pdf',
      }),
      'synthetic',
      type,
    )
  ).document;
}
async function extracted() {
  const doc = await upload();
  const result = await docs.extract(doc.id, true);
  return { doc, rx: await medical.prescription(result.prescriptionId!) };
}
async function accepted() {
  const { doc, rx } = await extracted();
  await medical.reviewItem(rx.id, rx.items[0].id, {
    revision: 0,
    reviewStatus: 'accepted',
  });
  return { doc, rx: await medical.prescription(rx.id) };
}
const confirmBody = (rx: Awaited<ReturnType<typeof medical.prescription>>) => ({
  itemIds: [rx.items[0].id],
  investigationIndexes: [0],
  confirmFollowUp: true,
  confirm: true,
  acknowledgeWarnings: true,
});
function routes(owner = user) {
  const app = new Hono<ReportsEnv>();
  app.use('*', async (c, next) => {
    c.set('userId', owner);
    await next();
  });
  app.onError(handleError);
  return app.route('/api', createMedicalRoutes(processor));
}
describe('V1.2 medical documents and prescription lifecycle', () => {
  it('requires explicit confirmation and a resolved dose before atomically saving a chat medicine and schedule', async () => {
    const medicine = { ...syntheticMedication, dosageAmount: null, dosageUnit: null };
    const schedule = {
      times: ['10:00'],
      daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
      startDate: null,
      endDate: null,
      verified: true,
    };
    await expect(
      medical.confirmMedicationEntry(
        { medication: medicine, schedule, timezone: 'Asia/Kolkata', confirm: true },
        'chat-entry',
      ),
    ).rejects.toMatchObject({ code: 'UNRESOLVED_SCHEDULE' });
    expect((await medical.medications(25, 1)).data).toHaveLength(0);
    await expect(
      medical.confirmMedicationEntry(
        { medication: medicine, schedule: null, timezone: 'Asia/Kolkata' },
        'chat-entry',
      ),
    ).rejects.toThrow();
    const input = {
      medication: { ...syntheticMedication, status: 'active' },
      schedule,
      timezone: 'Asia/Kolkata',
      confirm: true,
    };
    const first = await medical.confirmMedicationEntry(input, 'chat-entry'),
      second = await medical.confirmMedicationEntry(input, 'chat-entry');
    expect(second.medication.id).toBe(first.medication.id);
    expect(second.alreadySaved).toBe(true);
    expect((await medical.medications(25, 1)).data).toHaveLength(1);
    expect((await medical.schedule('2026-12-20', 25, 1)).data).toHaveLength(1);
    expect((await medical.medicationEntry('chat-entry'))?.medication.id).toBe(
      first.medication.id,
    );
    expect(await medicalService(db, other).medicationEntry('chat-entry')).toBeNull();
    await expect(
      medical.confirmMedicationEntry(
        { ...input, schedule: { ...schedule, times: ['11:00'] } },
        'chat-entry',
      ),
    ).rejects.toMatchObject({ code: 'IDEMPOTENCY_CONFLICT' });
    expect((await medical.page('medication_schedules', 25, 1)).data).toHaveLength(1);
  });
  it('keeps a colliding manual schedule key from partially saving a new card', async () => {
    const existing = await medical.createMedication(syntheticMedication, 'existing');
    const schedule = {
      times: ['08:00'],
      daysOfWeek: [1],
      startDate: null,
      endDate: null,
      verified: true,
    };
    await medical.setSchedule(existing.id, schedule, 'card:schedule');
    await expect(
      medical.confirmMedicationEntry(
        {
          medication: syntheticMedication,
          schedule,
          timezone: 'Asia/Kolkata',
          confirm: true,
        },
        'card',
      ),
    ).rejects.toMatchObject({ status: 409 });
    expect(await medical.medicationEntry('card')).toBeNull();
    expect((await medical.medications(25, 1)).data).toHaveLength(1);
  });
  it('rolls back the medicine if its associated schedule insert fails', async () => {
    await db
      .prepare(
        "CREATE TRIGGER synthetic_schedule_failure BEFORE INSERT ON medication_schedules BEGIN SELECT RAISE(ABORT, 'synthetic schedule failure'); END",
      )
      .run();
    try {
      await expect(
        medical.confirmMedicationEntry(
          {
            medication: syntheticMedication,
            schedule: {
              times: ['10:00'],
              daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
              startDate: null,
              endDate: null,
              verified: true,
            },
            timezone: 'Asia/Kolkata',
            confirm: true,
          },
          'atomic-entry',
        ),
      ).rejects.toThrow();
      expect((await medical.medications(25, 1)).data).toHaveLength(0);
    } finally {
      await db.prepare('DROP TRIGGER synthetic_schedule_failure').run();
    }
  });
  it('keeps a medicine-only save explicit, serializes retries, and checks the reviewed time zone', async () => {
    const input = {
      medication: syntheticMedication,
      schedule: null,
      timezone: 'Asia/Kolkata',
      confirm: true,
    };
    const results = await Promise.all([
      medical.confirmMedicationEntry(input, 'same-card'),
      medical.confirmMedicationEntry(input, 'same-card'),
    ]);
    expect(results[0].medication.id).toBe(results[1].medication.id);
    expect(results[0].schedule).toBeNull();
    expect((await medical.page('medication_schedules', 25, 1)).data).toHaveLength(0);
    await repository(db, user).saveProfile({
      name: 'Synthetic A',
      timezone: 'UTC',
      dateOfBirth: null,
      medicalHistory: '',
      preferredLanguage: 'English',
      prescribedFluidTargetMl: null,
    });
    await expect(
      medical.confirmMedicationEntry(
        {
          ...input,
          schedule: {
            times: ['10:00'],
            daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
            startDate: null,
            endDate: null,
            verified: true,
          },
        },
        'new-card',
      ),
    ).rejects.toMatchObject({ code: 'TIMEZONE_CHANGED' });
  });

  it('keeps laboratory and prescription histories separate in one mixed-content upload', async () => {
    const doc = await upload('laboratory_report');
    await docs.extract(doc.id, true);
    const lab = reportService(env, user, processor.laboratory);
    const item = (await lab.extractions(doc.id, 25, 1)).data[0];
    await lab.review(doc.id, item.id, { revision: 0, reviewStatus: 'accepted' });
    await lab.confirm(doc.id, {
      extractionIds: [item.id],
      confirm: true,
      acknowledgeWarnings: true,
    });
    const before = await reportsRepository(db, user).get(doc.id);
    await docs.setType(doc.id, 'prescription', (await docs.get(doc.id)).revision);
    const extracted = await docs.extract(doc.id, true),
      rx = await medical.prescription(extracted.prescriptionId!);
    await medical.reviewItem(rx.id, rx.items[0].id, {
      revision: 0,
      reviewStatus: 'accepted',
    });
    await medical.confirm(rx.id, confirmBody(rx));
    await docs.classify(doc.id, true);
    const after = await reportsRepository(db, user).get(doc.id);
    expect(after.runVersion).toBe(before.runVersion);
    expect(after.extractionVersion).toBe(before.extractionVersion);
    expect(
      (await lab.extractions(doc.id, 25, 1)).data[0].confirmedLabResultId,
    ).toBeTruthy();
    expect((await healthService(repository(db, user)).labs.list()).length).toBe(1);
    const labEvent = (await medical.timeline(25, 1)).data.find(
      (event) => event.type === 'laboratory',
    );
    expect(labEvent?.eventDate).toBe('2026-12-18');
    expect((await medical.medications(25, 1)).data.length).toBe(1);
    expect((await reportsRepository(db, user).list(25, 1)).total).toBe(1);
  });
  it('never imports stopping instructions as an active medication or schedule', async () => {
    const stopping = {
      ...processor,
      prescription: async () => ({
        ...structuredClone(syntheticPrescription),
        medications: [
          {
            ...syntheticMedication,
            documentedAction: 'stop' as const,
            originalInstructions: 'Stop ExampleMed A.',
          },
        ],
      }),
    };
    const doc = await upload(),
      service = documentService(env, user, stopping),
      output = await service.extract(doc.id, true),
      rx = await medical.prescription(output.prescriptionId!);
    await medical.reviewItem(rx.id, rx.items[0].id, {
      revision: 0,
      reviewStatus: 'accepted',
    });
    await medical.confirm(rx.id, confirmBody(rx));
    expect((await medical.medications(25, 1, 'active')).data).toHaveLength(0);
    expect((await medical.medications(25, 1, 'discontinued')).data).toHaveLength(1);
    expect((await medical.schedule('2026-12-20', 25, 1)).data).toHaveLength(0);
  });
  it('allows only one confirmation across repeated extraction drafts from the same original', async () => {
    const first = await extracted(),
      next = await docs.extract(first.doc.id, true),
      second = await medical.prescription(next.prescriptionId!);
    await medical.reviewItem(first.rx.id, first.rx.items[0].id, {
      revision: 0,
      reviewStatus: 'accepted',
    });
    await medical.reviewItem(second.id, second.items[0].id, {
      revision: 0,
      reviewStatus: 'accepted',
    });
    await medical.confirm(first.rx.id, confirmBody(first.rx));
    await expect(medical.confirm(second.id, confirmBody(second))).rejects.toMatchObject({
      code: 'CONFIRMATION_CONFLICT',
    });
    expect((await medical.medications(25, 1)).data).toHaveLength(1);
  });
  it('does not activate orphaned drafts after original deletion', async () => {
    const { doc, rx } = await accepted();
    await docs.remove(doc.id, 'keep');
    await expect(medical.confirm(rx.id, confirmBody(rx))).rejects.toMatchObject({
      code: 'ORIGINAL_UNAVAILABLE',
    });
    expect((await medical.medications(25, 1)).data).toHaveLength(0);
  });
  it('serializes concurrent confirmations and retains exactly one set of clinical records', async () => {
    const { rx } = await accepted();
    const results = await Promise.allSettled([
      medical.confirm(rx.id, confirmBody(rx)),
      medical.confirm(rx.id, confirmBody(rx)),
    ]);
    expect(results.some((r) => r.status === 'fulfilled')).toBe(true);
    await medical.confirm(rx.id, confirmBody(rx));
    expect((await medical.medications(25, 1)).data).toHaveLength(1);
    expect((await medical.page('test_orders', 25, 1)).data).toHaveLength(1);
  });

  it('reuses private report storage, deduplicates uploads and classifies with explicit consent', async () => {
    const doc = await upload('unknown');
    await expect(docs.classify(doc.id, false)).rejects.toMatchObject({
      code: 'CONSENT_REQUIRED',
    });
    const result = await docs.classify(doc.id, true);
    expect(result.document.documentType).toBe('prescription');
    expect(result.document.typeConfirmed).toBe(false);
    const selectedType = await docs.setType(
      doc.id,
      'prescription',
      result.document.revision,
    );
    const automaticType = await docs.setType(doc.id, 'unknown', selectedType.revision);
    expect(automaticType.typeConfirmed).toBe(false);
    expect(automaticType.classification).toBeNull();
    const detectedAgain = await docs.classify(doc.id, true);
    expect(detectedAgain.document.documentType).toBe('prescription');
    const second = await upload();
    expect(second.id).toBe(doc.id);
    expect((await reportsRepository(db, user).list(25, 1)).total).toBe(1);
    expect(JSON.stringify(await docs.list(25, 1))).not.toContain('object_key');
    const extraction = await docs.extract(doc.id, true);
    expect(extraction.prescriptionId).toBeTruthy();
    expect((await medical.medications(25, 1)).data).toEqual([]);
  });
  it('supports page text inspection with positions and safe visual fallback', async () => {
    const digital = await inspectDocument({
      bytes: await syntheticPdf(),
      mimeType: 'application/pdf',
      pageCount: 1,
      signal: new AbortController().signal,
    });
    expect(digital.pages).toHaveLength(1);
    expect(digital.pages[0].runs.length).toBeGreaterThan(0);
    expect(digital.pages[0].runs[0].x).toBeTypeOf('number');
    expect(
      (
        await inspectDocument({
          bytes: tinyPng(),
          mimeType: 'image/png',
          pageCount: 1,
          signal: new AbortController().signal,
        })
      ).strategy,
    ).toBe('visual');
  });
  it('preserves immutable extraction and revisions; acceptance alone never activates medications', async () => {
    const { rx } = await extracted(),
      item = rx.items[0];
    const reviewed = await medical.reviewItem(rx.id, item.id, {
      revision: 0,
      reviewStatus: 'accepted',
      corrections: { originalMedicationName: 'Corrected synthetic name' },
    });
    expect(reviewed.items[0].original.originalMedicationName).toBe('ExampleMed A');
    expect(reviewed.items[0].effective.originalMedicationName).toBe(
      'Corrected synthetic name',
    );
    expect((await medical.medications(25, 1)).data).toEqual([]);
    await expect(
      medical.reviewItem(rx.id, item.id, { revision: 0, reviewStatus: 'accepted' }),
    ).rejects.toMatchObject({ code: 'REVIEW_CONFLICT' });
  });
  it('atomically confirms selected medications, tests and follow-up; retries do not duplicate', async () => {
    const { doc, rx } = await accepted(),
      body = confirmBody(rx);
    await medical.confirm(rx.id, body);
    await medical.confirm(rx.id, body);
    expect((await medical.medications(25, 1)).data).toHaveLength(1);
    expect((await medical.page('test_orders', 25, 1)).data).toHaveLength(1);
    expect((await medical.page('appointments', 25, 1)).data).toHaveLength(1);
    expect((await medical.schedule('2026-12-20', 25, 1)).data).toEqual([]);
    await expect(
      medical.reviewItem(rx.id, rx.items[0].id, {
        revision: 1,
        reviewStatus: 'rejected',
      }),
    ).rejects.toMatchObject({ code: 'ITEM_LOCKED' });
    await expect(docs.extract(doc.id, true)).rejects.toMatchObject({
      code: 'PRESCRIPTION_LOCKED',
    });
    await expect(medical.confirm(rx.id, { ...body, itemIds: [] })).rejects.toMatchObject({
      code: 'CONFIRMATION_CONFLICT',
    });
  });
  it('does not create a schedule from abbreviations, tapering, PRN or unresolved dose', async () => {
    const fixed = {
      times: ['08:00'],
      daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
      startDate: null,
      endDate: null,
      verified: true as const,
    };
    expect(() =>
      validateSchedule(
        { ...syntheticMedication, frequency: 'BD' },
        fixed,
        syntheticMedication,
      ),
    ).toThrow();
    expect(() =>
      validateSchedule(
        { ...syntheticMedication, dosageAmount: null },
        fixed,
        syntheticMedication,
      ),
    ).toThrow();
    expect(() =>
      validateSchedule(syntheticMedication, fixed, {
        ...syntheticMedication,
        asNeededInstructions: 'as needed',
      }),
    ).toThrow();
    const { rx } = await extracted();
    await expect(
      medical.reviewItem(rx.id, rx.items[1].id, {
        revision: 0,
        reviewStatus: 'accepted',
        schedule: fixed,
      }),
    ).rejects.toMatchObject({ code: 'TEXT_ONLY_SCHEDULE' });
    await medical.reviewItem(rx.id, rx.items[0].id, {
      revision: 0,
      reviewStatus: 'accepted',
      schedule: fixed,
    });
    await medical.confirm(rx.id, confirmBody(rx));
    expect((await medical.schedule('2026-12-20', 25, 1)).data).toHaveLength(1);
  });
  it('returns complete prescription pages, recovers stale drafts and isolates owners', async () => {
    const { rx } = await accepted();
    await db
      .prepare(
        "UPDATE prescriptions SET state='confirming:stale', updated_at=? WHERE id=?",
      )
      .bind('2000-01-01T00:00:00.000Z', rx.id)
      .run();
    expect((await medical.listPrescriptions(25, 1)).data).toEqual([]);
    expect((await medical.listPrescriptions(25, 1, true)).data).toEqual([rx]);
    const confirmed = await medical.confirm(rx.id, confirmBody(rx));
    expect(await medical.listPrescriptions(100, 1)).toMatchObject({
      data: [confirmed],
      meta: { total: 1, hasMore: false },
    });
    expect(await medical.listPrescriptions(1, 2)).toMatchObject({
      data: [],
      meta: { total: 1 },
    });
    expect((await medicalService(db, other).listPrescriptions(25, 1, true)).data).toEqual(
      [],
    );
  });
  it('filters adherence by instants even when timestamps use different UTC offsets', async () => {
    const med = await medical.createMedication(syntheticMedication, 'medicine');
    await medical.logAdherence(
      {
        medicationId: med.id,
        status: 'taken',
        occurredAt: '2020-01-02T01:00:00+05:30',
        scheduledFor: null,
        notes: '',
        sideEffects: '',
      },
      'event',
    );
    const page = async (from: string, to: string) =>
      routes().request(
        '/api/medication-logs?' + new URLSearchParams({ from, to }),
        {},
        env,
      );
    const first = await page('2020-01-01T19:30:00Z', '2020-01-01T19:30:00Z');
    expect(await first.json()).toMatchObject({ meta: { total: 1 } });
    const next = await page('2020-01-02T00:00:00Z', '2020-01-03T00:00:00Z');
    expect(await next.json()).toMatchObject({ meta: { total: 0 } });
    expect((await page('2020-01-02T00:00:00Z', '2020-01-01T00:00:00Z')).status).toBe(400);
  });
  it('requires a laboratory document for completed tests on creation and edit', async () => {
    const doc = await upload('prescription');
    const data = {
      title: 'Test',
      date: null,
      interval: null,
      instructions: '',
      status: 'completed',
      completedDocumentId: doc.id,
    };
    await expect(medical.saveWork('test_orders', data, 'invalid')).rejects.toMatchObject({
      code: 'LAB_DOCUMENT_REQUIRED',
    });
    const test = await medical.saveWork(
      'test_orders',
      { ...data, completedDocumentId: null },
      'valid',
    );
    await expect(
      medical.updateWork('test_orders', test.id, { revision: 0, data }),
    ).rejects.toMatchObject({ code: 'LAB_DOCUMENT_REQUIRED' });
  });
  it('retires old fixed times on edit and respects medication dates after renewed verification', async () => {
    const med = await medical.createMedication(syntheticMedication, 'editable');
    const fixed = {
      times: ['08:00'],
      daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
      startDate: null,
      endDate: null,
      verified: true,
    };
    await medical.setSchedule(med.id, fixed, 'before');
    expect((await medical.schedule('2026-12-20', 25, 1)).data).toHaveLength(1);
    await medical.reconcileMedication(med.id, {
      medication: { ...syntheticMedication, endDate: '2026-12-21' },
      revision: 0,
      confirm: true,
      reason: 'Corrected prescription dates',
    });
    expect((await medical.schedule('2026-12-20', 25, 1)).data).toHaveLength(0);
    await medical.setSchedule(med.id, fixed, 'after');
    expect((await medical.schedule('2026-12-20', 25, 1)).data).toHaveLength(1);
    expect((await medical.schedule('2026-12-22', 25, 1)).data).toHaveLength(0);
    expect((await medical.page('medication_schedules', 25, 1)).data).toHaveLength(2);
  });
  it('records explicit adherence and side effects without inventing missed events', async () => {
    const { rx } = await accepted();
    await medical.confirm(rx.id, confirmBody(rx));
    const med = (await medical.medications(25, 1)).data[0];
    expect((await medical.page('medication_logs', 25, 1)).data).toEqual([]);
    const data = {
      medicationId: med.id,
      status: 'taken',
      occurredAt: new Date().toISOString(),
      scheduledFor: null,
      notes: 'Patient report',
      sideEffects: 'Patient reported nausea',
    };
    await medical.logAdherence(data, 'adherence-1');
    await medical.logAdherence(data, 'adherence-1');
    expect((await medical.page('medication_logs', 25, 1)).data).toHaveLength(1);
    await expect(
      medical.logAdherence({ ...data, status: 'missed' }, 'adherence-1'),
    ).rejects.toMatchObject({ code: 'IDEMPOTENCY_CONFLICT' });
    await expect(
      medical.logAdherence({ ...data, occurredAt: '2099-01-01T00:00:00Z' }, 'future'),
    ).rejects.toMatchObject({ code: 'FUTURE_ADHERENCE' });
  });
  it('compares historical prescriptions without inferring discontinuation and reconciles only on confirmation', async () => {
    const first = await accepted();
    await medical.confirm(first.rx.id, confirmBody(first.rx));
    const otherFile = new File(
      [Uint8Array.from(await syntheticPdf({ pages: 2 }))],
      'new-prescription.pdf',
      { type: 'application/pdf' },
    );
    const doc = (await docs.upload(otherFile, 'synthetic', 'prescription')).document;
    const result = await docs.extract(doc.id, true);
    const rx = await medical.prescription(result.prescriptionId!);
    await medical.reviewItem(rx.id, rx.items[1].id, {
      revision: 0,
      reviewStatus: 'accepted',
    });
    await medical.confirm(rx.id, { ...confirmBody(rx), itemIds: [rx.items[1].id] });
    const comparison = await medical.compare(first.rx.id, rx.id);
    expect(comparison.notListed).toEqual(['ExampleMed A']);
    expect((await medical.medications(25, 1, 'active')).data).toHaveLength(2);
    const med = (await medical.medications(25, 1, 'active')).data[0];
    await expect(
      medical.reconcileMedication(med.id, {
        revision: 0,
        status: 'discontinued',
        reason: 'Source explicitly documents stopping',
      }),
    ).rejects.toThrow();
    await medical.reconcileMedication(med.id, {
      revision: 0,
      status: 'discontinued',
      reason: 'Explicit user confirmation of documented change',
      confirm: true,
    });
    expect((await medical.medications(25, 1, 'active')).data).toHaveLength(1);
  });
  it('retains prescription provenance after original deletion and cleans up all new tables on account deletion', async () => {
    const { doc, rx } = await accepted();
    await medical.confirm(rx.id, confirmBody(rx));
    await docs.remove(doc.id, 'keep');
    expect((await medical.prescription(rx.id)).documentId).toBeNull();
    expect((await medical.medications(25, 1)).data[0].documentId).toBeNull();
    await reportService(env, user).deleteAccount();
    expect(
      (
        await db
          .prepare('SELECT count(*) AS n FROM medications WHERE user_id=?')
          .bind(user)
          .first<{ n: number }>()
      )?.n,
    ).toBe(0);
  });
  it('enforces ownership on files, prescriptions, correction, adherence, linking and every API family', async () => {
    const { doc, rx } = await accepted();
    await medical.confirm(rx.id, confirmBody(rx));
    const med = (await medical.medications(25, 1)).data[0],
      foreign = medicalService(db, other),
      foreignDocs = documentService(env, other, processor);
    await expect(foreignDocs.file(doc.id)).rejects.toMatchObject({ status: 404 });
    await expect(foreign.prescription(rx.id)).rejects.toMatchObject({ status: 404 });
    await expect(
      foreign.logAdherence(
        {
          medicationId: med.id,
          status: 'taken',
          occurredAt: new Date().toISOString(),
          scheduledFor: null,
          notes: '',
          sideEffects: '',
        },
        'foreign',
      ),
    ).rejects.toMatchObject({ status: 404 });
    await expect(
      foreign.saveWork(
        'test_orders',
        {
          title: 'Test',
          date: null,
          interval: null,
          instructions: '',
          status: 'completed',
          completedDocumentId: doc.id,
        },
        'foreign-test',
      ),
    ).rejects.toMatchObject({ status: 404 });
    for (const path of [
      'documents',
      'prescriptions',
      'medications',
      'medication-logs',
      'test-orders',
      'appointments',
      'medical-timeline',
    ]) {
      const r = await routes(other).request('/api/' + path, {}, env);
      expect(r.status).toBe(200);
      expect(((await r.json()) as { data: unknown[] }).data).toEqual([]);
    }
    for (const path of [`documents/${doc.id}`, `prescriptions/${rx.id}`])
      expect((await routes(other).request('/api/' + path, {}, env)).status).toBe(404);
  });
  it('stores unsupported types as metadata and validates classification ranges and failures', async () => {
    const doc = await upload('unknown');
    await docs.setType(doc.id, 'biopsy_report', doc.revision);
    await expect(docs.extract(doc.id, true)).rejects.toMatchObject({
      code: 'METADATA_ONLY',
    });
    const invalid = {
      ...processor,
      classify: async () => ({
        ...(await processor.classify({} as never, {} as never)),
        pages: [
          { type: 'prescription' as const, from: 1, to: 99, evidence: 'bad range' },
        ],
      }),
    };
    await expect(
      documentService(env, user, invalid).classify(doc.id, true),
    ).rejects.toMatchObject({ code: 'INVALID_CLASSIFICATION' });
    expect((await reportsRepository(db, user).get(doc.id)).status).toBe('failed');
    const failing = {
      ...processor,
      prescription: async () => {
        throw new Error('private medical details must never leak');
      },
    };
    await docs.setType(doc.id, 'prescription', (await docs.get(doc.id)).revision);
    await expect(
      documentService(env, user, failing).extract(doc.id, true),
    ).rejects.toMatchObject({ code: 'EXTRACTION_FAILED' });
    expect((await medical.medications(25, 1)).data).toEqual([]);
  });
  it('recovers interrupted processing and leaves failed attempts out of clinical records', async () => {
    const doc = await upload();
    await reportsRepository(db, user).claimExtraction(
      doc.id,
      'stale',
      1000,
      'mock',
      'test',
      20,
      'prescription',
    );
    await db
      .prepare('UPDATE medical_reports SET lease_expires_at=? WHERE id=?')
      .bind('2000-01-01T00:00:00Z', doc.id)
      .run();
    expect((await docs.get(doc.id)).reportStatus).toBe('failed');
    await docs.extract(doc.id, true);
    expect((await medical.medications(25, 1)).data).toEqual([]);
  });
  it('only exposes confirmed prescriptions through agent tools and verifies adherence evidence', async () => {
    const { rx } = await accepted();
    const ctx = createContext(
      {
        db,
        userId: user,
        timezone: 'Asia/Kolkata',
        conversationId: 'test',
        requestId: 'test',
        now: new Date().toISOString(),
        assertActive: async () => {},
      },
      'I took ExampleMed A today',
    );
    const agent = tools(healthService(repository(db, user)), ctx);
    const before = await agent.getPrescriptions.execute!(
      { page: 1, limit: 20 },
      {} as never,
    );
    expect(before).toMatchObject({ kind: 'medical', records: [] });
    await medical.confirm(rx.id, confirmBody(rx));
    const result = await agent.getCurrentMedications.execute!(
      { page: 1, limit: 20 },
      {} as never,
    );
    expect(result).toMatchObject({
      kind: 'medical',
      records: [{ title: 'ExampleMed A' }],
    });
    const logged = await agent.logMedicationAdherence.execute!(
      { medicationId: rx.items[0].id, sourceIndex: 0, status: 'taken', sideEffects: '' },
      {} as never,
    );
    expect(logged).toMatchObject({ kind: 'medical', saved: true });
    const absent = await agent.logMedicationAdherence.execute!(
      { medicationId: rx.items[0].id, sourceIndex: 0, status: 'missed', sideEffects: '' },
      {} as never,
    );
    expect(absent).toMatchObject({ kind: 'clarification' });
    expect(
      (await medical.timeline(25, 1)).data.some(
        (r) => r.type === 'prescription' && r.eventDate === '2026-12-18',
      ),
    ).toBe(true);
  });
  it('bounds pagination and strictly validates unexpected owner-controlled input', async () => {
    expect((await routes().request('/api/medications?limit=1001', {}, env)).status).toBe(
      400,
    );
    const bad = await routes().request(
      '/api/medications',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': 'bad' },
        body: JSON.stringify({ ...syntheticMedication, userId: other }),
      },
      env,
    );
    expect(bad.status).toBe(400);
  });
  it('never sends a document to the model without consent', async () => {
    const spy = vi.fn(processor.prescription),
      doc = await upload();
    await expect(
      documentService(env, user, { ...processor, prescription: spy }).extract(
        doc.id,
        false,
      ),
    ).rejects.toMatchObject({ code: 'CONSENT_REQUIRED' });
    expect(spy).not.toHaveBeenCalled();
  });
});
