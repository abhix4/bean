import { medicationEntrySchema } from '../../../../../packages/shared/src/medication-entry';
import { z } from 'zod';
import {
  medicalRepository,
  type MedicalTable,
  type SqlRow,
} from '../../repositories/medical.repository';
import { repository } from '../../repositories/health';
import {
  medicationFieldsSchema,
  prescriptionExtractionSchema,
  medicationReviewSchema,
  prescriptionReviewSchema,
  prescriptionConfirmSchema,
  medicationInputSchema,
  fixedScheduleSchema,
  adherenceSchema,
  workItemSchema,
  treatmentEventSchema,
  type MedicationFields,
  type PrescriptionDetail,
  type MedicalRecord,
  type TimelineEntry,
  type FixedSchedule,
} from '../../../../../packages/shared/src/medical';
import { validateMedication, validateSchedule } from './validation';
import { AppError } from '../../utils/errors';
import { dateKey } from '../../../../../packages/shared/src';
export function medicalRecord(row: SqlRow): MedicalRecord {
  return {
    id: String(row.id),
    documentId: row.document_id as string | null,
    prescriptionId: row.prescription_id as string | null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    revision: Number(row.revision),
    data: JSON.parse(String(row.payload_json)),
  };
}
export function medicalService(db: D1Database, userId: string) {
  const repo = medicalRepository(db, userId);
  const parsed = (row: SqlRow) =>
    prescriptionExtractionSchema.parse(JSON.parse(String(row.original_json)));
  async function prescription(
    id: string,
    includeDraft = true,
  ): Promise<PrescriptionDetail> {
    let row = await repo.prescription(id);
    if (
      String(row.state).startsWith('confirming:') &&
      String(row.updated_at) < new Date(Date.now() - 120000).toISOString()
    ) {
      await repo
        .statement(
          "UPDATE prescriptions SET state='draft' WHERE id=? AND user_id=? AND state=? AND updated_at=?",
          [id, userId, row.state, row.updated_at],
        )
        .run();
      row = await repo.prescription(id);
    }
    if (!includeDraft && row.state !== 'confirmed')
      throw new AppError(404, 'NOT_FOUND', 'Record not found');
    const doc = row.document_id ? await repo.document(String(row.document_id)) : null;
    const items = await repo.all(
      'SELECT * FROM prescription_items WHERE prescription_id=? AND user_id=? ORDER BY item_index',
      [id, userId],
    );
    return prescriptionDetail(row, items, Number(doc?.page_count ?? 200));
  }
  function prescriptionDetail(
    row: SqlRow,
    items: SqlRow[],
    pageCount: number,
  ): PrescriptionDetail {
    const original = parsed(row),
      metadata = { ...original.metadata, ...JSON.parse(String(row.corrections_json)) };
    return {
      id: String(row.id),
      documentId: row.document_id as string | null,
      state: String(row.state),
      revision: Number(row.revision),
      original,
      confirmation: row.confirmed_json
        ? prescriptionConfirmSchema.parse(JSON.parse(String(row.confirmed_json)))
        : null,
      metadata,
      createdAt: String(row.created_at),
      version: String(row.version),
      warnings: original.warnings,
      items: items.map((item) => {
        const original = medicationFieldsSchema.parse(
            JSON.parse(String(item.original_json)),
          ),
          effective = medicationFieldsSchema.parse({
            ...original,
            ...JSON.parse(String(item.corrections_json)),
          });
        return {
          id: String(item.id),
          revision: Number(item.revision),
          reviewStatus: String(item.review_status),
          original,
          effective,
          schedule: item.schedule_json
            ? fixedScheduleSchema.parse(JSON.parse(String(item.schedule_json)))
            : null,
          warnings: validateMedication(effective, pageCount, original),
          confirmed: !!item.confirmed,
        };
      }),
    };
  }
  async function listPrescriptions(limit: number, page: number, includeDraft = false) {
    const condition = includeDraft ? '' : " AND state='confirmed'";
    const selected = `FROM prescriptions WHERE user_id=?${condition} ORDER BY created_at DESC,id DESC LIMIT ? OFFSET ?`;
    const params = [userId, limit, (page - 1) * limit];
    // Query the page and its items in the same D1 snapshot. An ID subquery
    // avoids repeating large extraction payloads or exceeding D1's bind limit.
    const queries = [
      repo.statement(
        `SELECT p.*, r.page_count
        FROM (SELECT * ${selected}) p
        LEFT JOIN medical_reports r ON r.id=p.document_id AND r.user_id=p.user_id
        ORDER BY p.created_at DESC,p.id DESC`,
        params,
      ),
      repo.statement(
        `SELECT id, prescription_id, original_json, corrections_json, schedule_json,
        review_status, revision, confirmed FROM prescription_items
        WHERE user_id=? AND prescription_id IN (SELECT id ${selected})
        ORDER BY prescription_id, item_index`,
        [userId, ...params],
      ),
      repo.statement(
        `SELECT count(*) AS n FROM prescriptions WHERE user_id=?${condition}`,
        [userId],
      ),
    ];
    if (includeDraft) {
      queries.unshift(
        repo.statement(
          "UPDATE prescriptions SET state='draft' WHERE user_id=? AND state LIKE 'confirming:%' AND updated_at<?",
          [userId, new Date(Date.now() - 120000).toISOString()],
        ),
      );
    }
    const [rows, items, count] = (await db.batch<SqlRow>(queries)).slice(-3);
    const grouped = new Map<string, SqlRow[]>();
    for (const item of items.results) {
      const id = String(item.prescription_id);
      const group = grouped.get(id);
      if (group) group.push(item);
      else grouped.set(id, [item]);
    }
    const total = Number(count.results[0].n);
    return {
      data: rows.results.map((row) =>
        prescriptionDetail(
          row,
          grouped.get(String(row.id)) ?? [],
          Number(row.page_count ?? 200),
        ),
      ),
      meta: { limit, page, total, hasMore: page * limit < total },
    };
  }
  async function page(
    table: MedicalTable,
    limit: number,
    p: number,
    where = '',
    values: unknown[] = [],
  ) {
    const result = await repo.list(table, limit, p, where, values);
    return {
      data: result.rows.map(medicalRecord),
      meta: { limit, page: p, total: result.total, hasMore: p * limit < result.total },
    };
  }
  async function validateCompletion(
    table: 'test_orders' | 'appointments',
    documentId: string | null,
  ) {
    if (!documentId) return;
    const doc = await repo.document(documentId);
    if (table === 'test_orders' && doc.document_type !== 'laboratory_report')
      throw new AppError(
        422,
        'LAB_DOCUMENT_REQUIRED',
        'Link completed tests to a laboratory report.',
      );
  }
  async function activeMedication(id: string) {
    const row = await repo.record('medications', id),
      data = medicationInputSchema.parse(JSON.parse(String(row.payload_json)));
    return { row, data };
  }
  return {
    prescription,
    listPrescriptions,
    async reviewItem(id: string, itemId: string, input: unknown) {
      await repo.assertActive();
      const patch = medicationReviewSchema.parse(input),
        rx = await prescription(id);
      const item = rx.items.find((item) => item.id === itemId);
      if (!item) throw new AppError(404, 'NOT_FOUND', 'Record not found');
      if (rx.state !== 'draft' || item.confirmed)
        throw new AppError(
          409,
          'ITEM_LOCKED',
          'Confirmed prescription history cannot be overwritten.',
        );
      const effective = medicationFieldsSchema.parse({
        ...item.effective,
        ...patch.corrections,
      });
      const schedule = patch.schedule === undefined ? item.schedule : patch.schedule;
      if (
        patch.reviewStatus === 'accepted' &&
        validateMedication(effective, 200, item.original).some((w) => w.blocking)
      )
        throw new AppError(
          422,
          'REVIEW_REQUIRED',
          'Resolve the medication name and dates before accepting.',
        );
      validateSchedule(effective, schedule, item.original);
      const now = new Date().toISOString(),
        corrections = { ...item.effective, ...patch.corrections };
      const updated = await repo
        .statement(
          `UPDATE prescription_items SET corrections_json=?,schedule_json=?,review_status=?,revision=revision+1,updated_at=?,review_history=json_insert(review_history,'$[#]',json(?))
        WHERE id=? AND prescription_id=? AND user_id=? AND revision=? AND confirmed=0 AND EXISTS (SELECT 1 FROM prescriptions WHERE id=? AND user_id=? AND state='draft') AND EXISTS (SELECT 1 FROM users WHERE id=? AND deletion_requested_at IS NULL)`,
          [
            JSON.stringify(corrections),
            schedule ? JSON.stringify(schedule) : null,
            patch.reviewStatus,
            now,
            JSON.stringify({
              at: now,
              corrections: patch.corrections ?? {},
              schedule,
              reviewStatus: patch.reviewStatus,
            }),
            itemId,
            id,
            userId,
            patch.revision,
            id,
            userId,
            userId,
          ],
        )
        .run();
      if (!updated.meta.changes)
        throw new AppError(
          409,
          'REVIEW_CONFLICT',
          'The item changed. Reload before editing.',
        );
      return prescription(id);
    },
    async reviewPrescription(id: string, input: unknown) {
      await repo.assertActive();
      const patch = prescriptionReviewSchema.parse(input),
        rx = await prescription(id);
      const previous = await repo.prescription(id),
        corrections = {
          ...JSON.parse(String(previous.corrections_json)),
          ...patch.corrections,
        };
      const metadata = { ...rx.original.metadata, ...corrections };
      prescriptionExtractionSchema.shape.metadata.parse(metadata);
      const result = await repo
        .statement(
          "UPDATE prescriptions SET corrections_json=?,revision=revision+1,updated_at=? WHERE id=? AND user_id=? AND state='draft' AND revision=? AND EXISTS (SELECT 1 FROM users WHERE id=? AND deletion_requested_at IS NULL)",
          [
            JSON.stringify(corrections),
            new Date().toISOString(),
            id,
            userId,
            patch.revision,
            userId,
          ],
        )
        .run();
      if (!result.meta.changes)
        throw new AppError(
          409,
          'REVIEW_CONFLICT',
          'The prescription changed or is already confirmed.',
        );
      return prescription(id);
    },
    async confirm(id: string, input: unknown) {
      await repo.assertActive();
      const body = prescriptionConfirmSchema.parse(input);
      const selection = JSON.stringify({
        ...body,
        itemIds: [...new Set(body.itemIds)].sort(),
        investigationIndexes: [...new Set(body.investigationIndexes)].sort(
          (a, b) => a - b,
        ),
      });
      const stored = await repo.prescription(id);
      if (stored.state === 'confirmed') {
        if (stored.confirmed_json !== selection)
          throw new AppError(
            409,
            'CONFIRMATION_CONFLICT',
            'This historical prescription was confirmed with a different selection.',
          );
        return prescription(id);
      }
      const rx = await prescription(id);
      if (!rx.documentId)
        throw new AppError(
          422,
          'ORIGINAL_UNAVAILABLE',
          'Unconfirmed records cannot be imported after their original document is deleted. Upload the original again for review.',
        );
      const selected = [...new Set(body.itemIds)].map((itemId) => {
        const item = rx.items.find((item) => item.id === itemId);
        if (!item) throw new AppError(404, 'NOT_FOUND', 'Record not found');
        if (item.reviewStatus !== 'accepted' || item.warnings.some((w) => w.blocking))
          throw new AppError(
            422,
            'REVIEW_REQUIRED',
            'Accept or correct every selected medication before confirming.',
          );
        validateSchedule(item.effective, item.schedule, item.original);
        return item;
      });
      if (rx.original.unreadable)
        throw new AppError(
          422,
          'UNREADABLE_DOCUMENT',
          'Unreadable prescriptions cannot create medication records.',
        );
      const investigations = [...new Set(body.investigationIndexes)].map((index) => {
        const test = rx.original.investigations[index];
        if (!test)
          throw new AppError(
            422,
            'INVALID_SELECTION',
            'An investigation selection is invalid.',
          );
        return { index, test };
      });
      if (body.confirmFollowUp && !rx.metadata.followUpDate)
        throw new AppError(
          422,
          'FOLLOW_UP_DATE_REQUIRED',
          'Confirm an exact follow-up date before creating an appointment.',
        );
      const now = new Date().toISOString(),
        token = 'confirming:' + crypto.randomUUID();
      const lock = await repo
        .statement(
          "UPDATE prescriptions SET state=?,updated_at=? WHERE id=? AND user_id=? AND state='draft' AND revision=? AND EXISTS (SELECT 1 FROM users WHERE id=prescriptions.user_id AND deletion_requested_at IS NULL) AND (document_id IS NULL OR EXISTS (SELECT 1 FROM medical_reports r WHERE r.id=prescriptions.document_id AND r.user_id=prescriptions.user_id AND r.status!='processing' AND r.storage_state='stored')) AND NOT EXISTS (SELECT 1 FROM prescriptions other WHERE other.document_id=prescriptions.document_id AND other.user_id=prescriptions.user_id AND other.id!=prescriptions.id AND (other.state='confirmed' OR other.state LIKE 'confirming:%'))",
          [token, now, id, userId, rx.revision],
        )
        .run();
      if (!lock.meta.changes)
        throw new AppError(
          409,
          'CONFIRMATION_CONFLICT',
          'Confirmation is running or the prescription changed. Reload and retry.',
        );
      try {
        if (selected.length) {
          const revisions = new Map(
            (
              await repo.all(
                'SELECT id,revision FROM prescription_items WHERE prescription_id=? AND user_id=?',
                [id, userId],
              )
            ).map((item) => [item.id, item.revision]),
          );
          if (selected.some((item) => revisions.get(item.id) !== item.revision))
            throw new AppError(
              409,
              'REVIEW_CONFLICT',
              'An item changed before confirmation. Reload and retry.',
            );
        }
        const profile = await repository(db, userId).profile(),
          timezone = profile.timezone || 'UTC';
        const guard =
          'EXISTS (SELECT 1 FROM prescriptions WHERE id=? AND user_id=? AND state=?) AND EXISTS (SELECT 1 FROM users WHERE id=? AND deletion_requested_at IS NULL)';
        const guards = [id, userId, token, userId];
        const statements: D1PreparedStatement[] = [];
        const insert = (
          table: MedicalTable,
          recordId: string,
          data: Record<string, unknown>,
          key: string,
          medicationId?: string,
          itemId?: string,
        ) => {
          const cols = [
            'id',
            'user_id',
            'document_id',
            'prescription_id',
            'payload_json',
            'idempotency_key',
            'created_at',
            'updated_at',
          ];
          const values: unknown[] = [
            recordId,
            userId,
            rx.documentId,
            id,
            JSON.stringify(data),
            key,
            now,
            now,
          ];
          if (table === 'medications') {
            cols.push('prescription_item_id');
            values.push(itemId ?? null);
          }
          if (table === 'medication_schedules') {
            cols.push('medication_id');
            values.push(medicationId);
          }
          statements.push(
            repo.statement(
              `INSERT OR IGNORE INTO ${table} (${cols.join(',')}) SELECT ${values.map(() => '?').join(',')} WHERE ${guard}`,
              [...values, ...guards],
            ),
          );
        };
        for (const item of selected) {
          insert(
            'medications',
            item.id,
            {
              ...item.effective,
              status:
                item.effective.documentedAction === 'stop' ? 'discontinued' : 'active',
            },
            'prescription-item:' + item.id,
            undefined,
            item.id,
          );
          if (item.schedule)
            insert(
              'medication_schedules',
              item.id,
              { ...item.schedule, timezone, medicationId: item.id },
              'prescription-schedule:' + item.id,
              item.id,
            );
          statements.push(
            repo.statement(
              `UPDATE prescription_items SET confirmed=1,updated_at=? WHERE id=? AND user_id=? AND revision=? AND review_status='accepted' AND ${guard}`,
              [now, item.id, userId, item.revision, ...guards],
            ),
          );
        }
        for (const { index, test } of investigations)
          insert(
            'test_orders',
            crypto.randomUUID(),
            {
              title: test.originalTestName,
              date: test.recommendedDate,
              interval: test.interval,
              instructions: test.originalInstructions ?? '',
              status: 'pending',
              completedDocumentId: null,
              sourcePage: test.sourcePage,
              sourceExcerpt: test.sourceExcerpt,
            },
            'prescription-test:' + id + ':' + index,
          );
        if (body.confirmFollowUp)
          insert(
            'appointments',
            crypto.randomUUID(),
            {
              title:
                'Follow-up' +
                (rx.metadata.doctorName ? ' with ' + rx.metadata.doctorName : ''),
              date: rx.metadata.followUpDate,
              interval: null,
              instructions: rx.metadata.originalInstructions ?? '',
              status: 'pending',
              completedDocumentId: null,
            },
            'prescription-follow-up:' + id,
          );
        if (rx.documentId) {
          statements.push(
            repo.statement(
              `UPDATE medical_documents SET state='completed',updated_at=? WHERE id=? AND user_id=? AND ${guard}`,
              [now, rx.documentId, userId, ...guards],
            ),
          );
          statements.push(
            repo.statement(
              `UPDATE medical_reports SET status='completed',updated_at=? WHERE id=? AND user_id=? AND ${guard}`,
              [now, rx.documentId, userId, ...guards],
            ),
          );
        }
        statements.push(
          repo.statement(
            `UPDATE prescriptions SET state='confirmed',confirmed_json=?,revision=revision+1,updated_at=? WHERE id=? AND user_id=? AND state=? AND EXISTS (SELECT 1 FROM users WHERE id=? AND deletion_requested_at IS NULL)`,
            [selection, now, id, userId, token, userId],
          ),
        );
        const results = await db.batch(statements);
        if (!results.at(-1)?.meta.changes)
          throw new AppError(409, 'CONFIRMATION_STOPPED', 'Confirmation was stopped.');
      } catch (error) {
        await repo
          .statement(
            "UPDATE prescriptions SET state='draft' WHERE id=? AND user_id=? AND state=?",
            [id, userId, token],
          )
          .run();
        throw error;
      }
      return prescription(id);
    },
    async compare(leftId: string, rightId: string) {
      const [left, right] = await Promise.all([
        prescription(leftId, false),
        prescription(rightId, false),
      ]);
      const leftItems = left.items.filter((item) => item.confirmed),
        rightItems = right.items.filter((item) => item.confirmed);
      const key = (item: { effective: MedicationFields }) =>
        (item.effective.originalMedicationName ?? '').trim().toLowerCase();
      const changes = rightItems.map((item) => {
        const matches = leftItems.filter((before) => key(before) === key(item));
        const before =
          matches.length === 1 &&
          rightItems.filter((after) => key(after) === key(item)).length === 1
            ? matches[0]
            : undefined;
        const fields = [
          'strength',
          'strengthUnit',
          'dosageAmount',
          'dosageUnit',
          'frequency',
          'duration',
          'originalInstructions',
        ] as const;
        return {
          name: item.effective.originalMedicationName,
          change: before
            ? 'documented_in_both'
            : matches.length
              ? 'ambiguous_match'
              : 'newly_listed',
          fields: before
            ? fields.filter((field) => before.effective[field] !== item.effective[field])
            : [],
          before: before?.effective ?? null,
          after: item.effective,
        };
      });
      return {
        leftId,
        rightId,
        changes,
        notListed: leftItems
          .filter((item) => !rightItems.some((after) => key(after) === key(item)))
          .map((item) => item.effective.originalMedicationName),
        notice:
          'Not listed does not mean discontinued. Reconcile medication changes explicitly; this comparison does not alter records.',
      };
    },
    page,
    medications: (limit: number, p: number, status?: string) =>
      page(
        'medications',
        limit,
        p,
        status ? "json_extract(payload_json,'$.status')=?" : '',
        status ? [status] : [],
      ),
    async medicationEntry(key: string) {
      const saved = await repo.medicationEntry(key);
      return saved
        ? {
            medication: medicalRecord(saved.medication),
            schedule: saved.schedule ? medicalRecord(saved.schedule) : null,
            alreadySaved: true,
          }
        : null;
    },
    async confirmMedicationEntry(input: unknown, key: string) {
      const entry = medicationEntrySchema.parse(input),
        item = entry.medication;
      const blockers = validateMedication(item, 200).filter((w) => w.blocking);
      if (blockers.length)
        throw new AppError(
          422,
          'REVIEW_REQUIRED',
          blockers.map((w) => w.message).join(' '),
        );
      if (item.documentedAction === 'stop' && item.status === 'active')
        throw new AppError(
          422,
          'DOCUMENTED_STOP',
          'Stopping instructions cannot create an active medication.',
        );
      if (entry.schedule && item.status !== 'active')
        throw new AppError(
          422,
          'INACTIVE_MEDICATION',
          'Only active medications can have a current schedule.',
        );
      validateSchedule(item, entry.schedule, item);
      const profile = await repository(db, userId).profile();
      if (entry.schedule && entry.timezone !== (profile.timezone || 'UTC'))
        throw new AppError(
          409,
          'TIMEZONE_CHANGED',
          'Your profile time zone changed. Review the medicine and time in Records before saving.',
        );
      const saved = await repo.confirmMedicationEntry(
        item,
        entry.schedule,
        key,
        profile.timezone || 'UTC',
      );
      return {
        medication: medicalRecord(saved.medication),
        schedule: saved.schedule ? medicalRecord(saved.schedule) : null,
        alreadySaved: saved.alreadySaved,
      };
    },
    async createMedication(input: unknown, key: string) {
      const item = medicationInputSchema.parse(input);
      const blockers = validateMedication(item, 200).filter((w) => w.blocking);
      if (blockers.length)
        throw new AppError(
          422,
          'REVIEW_REQUIRED',
          blockers.map((w) => w.message).join(' '),
        );
      if (item.documentedAction === 'stop' && item.status === 'active')
        throw new AppError(
          422,
          'DOCUMENTED_STOP',
          'Stopping instructions cannot be recorded as an active medication.',
        );
      return medicalRecord(await repo.create('medications', item, key));
    },
    async reconcileMedication(id: string, input: unknown) {
      const patch = z
        .object({
          revision: z.number().int().nonnegative(),
          status: z.enum(['active', 'ended', 'discontinued']).optional(),
          medication: z
            .object({
              ...medicationFieldsSchema.shape,
              originalMedicationName: z.string().trim().min(1).max(200),
            })
            .strict()
            .optional(),
          reason: z.string().trim().min(1).max(2000),
          confirm: z.literal(true),
        })
        .strict()
        .refine((v) => v.status !== undefined || v.medication !== undefined, {
          message: 'A status or medication details are required',
        })
        .parse(input);
      await repo.assertActive();
      const { row, data } = await activeMedication(id),
        now = new Date().toISOString();
      if (Number(row.revision) !== patch.revision)
        throw new AppError(409, 'REVIEW_CONFLICT', 'Medication changed. Reload.');
      const nextStatus = patch.status ?? data.status;
      let payload = { ...data, status: nextStatus };
      if (patch.medication) {
        const item = medicationInputSchema.parse({
          ...patch.medication,
          status: nextStatus,
        });
        const blockers = validateMedication(item, 200).filter((w) => w.blocking);
        if (blockers.length)
          throw new AppError(
            422,
            'REVIEW_REQUIRED',
            blockers.map((w) => w.message).join(' '),
          );
        payload = item;
      }
      if (payload.status === 'active' && payload.documentedAction === 'stop')
        throw new AppError(
          422,
          'DOCUMENTED_STOP',
          'Create a new explicitly prescribed medication record to record new instructions; the historical stopping instruction stays unchanged.',
        );
      const eventId = crypto.randomUUID();
      const timezone = (await repository(db, userId).profile()).timezone || 'UTC';
      const results = await db.batch([
        repo.statement(
          'INSERT INTO treatment_events (id,user_id,document_id,prescription_id,payload_json,idempotency_key,created_at,updated_at) SELECT ?,?,?,?,?,?,?,? WHERE EXISTS (SELECT 1 FROM medications WHERE id=? AND user_id=? AND revision=?) AND EXISTS (SELECT 1 FROM users WHERE id=? AND deletion_requested_at IS NULL)',
          [
            eventId,
            userId,
            row.document_id,
            row.prescription_id,
            JSON.stringify({
              title: patch.status
                ? 'Medication ' + patch.status + ': ' + data.originalMedicationName
                : 'Medication details updated: ' + payload.originalMedicationName,
              date: dateKey(now, timezone),
              notes: patch.reason,
              type: 'medication_change',
            }),
            'reconcile:' + id + ':' + patch.revision,
            now,
            now,
            id,
            userId,
            patch.revision,
            userId,
          ],
        ),
        repo.statement(
          'UPDATE medications SET payload_json=?,revision=revision+1,updated_at=? WHERE id=? AND user_id=? AND revision=? AND EXISTS (SELECT 1 FROM users WHERE id=? AND deletion_requested_at IS NULL)',
          [JSON.stringify(payload), now, id, userId, patch.revision, userId],
        ),
      ]);
      if (!results[1].meta.changes)
        throw new AppError(409, 'REVIEW_CONFLICT', 'Medication changed. Reload.');
      return medicalRecord(await repo.record('medications', id));
    },
    async setSchedule(id: string, input: unknown, key: string) {
      const schedule = fixedScheduleSchema.parse(input),
        { row, data } = await activeMedication(id);
      if (data.status !== 'active')
        throw new AppError(
          422,
          'INACTIVE_MEDICATION',
          'Only active medication records can have a current schedule.',
        );
      let original: MedicationFields = data;
      if (row.prescription_item_id) {
        const item = await repo.one(
          'SELECT original_json FROM prescription_items WHERE id=? AND user_id=?',
          [row.prescription_item_id, userId],
        );
        if (item)
          original = medicationFieldsSchema.parse(JSON.parse(String(item.original_json)));
      }
      validateSchedule(data, schedule, original);
      const profile = await repository(db, userId).profile();
      // Only one current fixed schedule is exposed; history remains immutable.
      return medicalRecord(
        await repo.create(
          'medication_schedules',
          {
            ...schedule,
            timezone: profile.timezone || 'UTC',
            medicationId: id,
            ...(row.revision ? { medicationRevision: row.revision } : {}),
          },
          key,
          {
            medicationId: id,
            documentId: row.document_id as string | null,
            prescriptionId: row.prescription_id as string | null,
          },
        ),
      );
    },
    async schedule(date: string, limit: number, p: number) {
      const day = new Date(date + 'T12:00:00Z').getUTCDay();
      // Keep immutable schedule history, but edits or reactivation require
      // another verification. Legacy schedules predate the revision field.
      const rows = await repo.all(
        `SELECT s.*,m.payload_json AS medication_json FROM medication_schedules s JOIN medications m ON m.id=s.medication_id AND m.user_id=s.user_id
        WHERE s.user_id=? AND json_extract(m.payload_json,'$.status')='active'
        AND coalesce(json_extract(s.payload_json,'$.medicationRevision')=m.revision,
          m.revision=0 OR s.created_at>m.updated_at)
        AND NOT EXISTS (SELECT 1 FROM medication_schedules newer WHERE newer.medication_id=s.medication_id AND newer.user_id=s.user_id AND (newer.created_at>s.created_at OR (newer.created_at=s.created_at AND newer.rowid>s.rowid)))
        AND EXISTS (SELECT 1 FROM json_each(json_extract(s.payload_json,'$.daysOfWeek')) WHERE value=?)
        AND (json_extract(s.payload_json,'$.startDate') IS NULL OR json_extract(s.payload_json,'$.startDate')<=?)
        AND (json_extract(s.payload_json,'$.endDate') IS NULL OR json_extract(s.payload_json,'$.endDate')>=?)
        AND (json_extract(m.payload_json,'$.startDate') IS NULL OR json_extract(m.payload_json,'$.startDate')<=?)
        AND (json_extract(m.payload_json,'$.endDate') IS NULL OR json_extract(m.payload_json,'$.endDate')>=?)
        ORDER BY s.created_at DESC,s.id DESC LIMIT ? OFFSET ?`,
        [userId, day, date, date, date, date, limit + 1, (p - 1) * limit],
      );
      const data = rows.slice(0, limit).map((row) => ({
        ...medicalRecord(row),
        medication: JSON.parse(String(row.medication_json)),
      }));
      return { data, meta: { limit, page: p, hasMore: rows.length > limit }, date };
    },
    async logAdherence(input: unknown, key: string) {
      const data = adherenceSchema.parse(input),
        { row } = await activeMedication(data.medicationId);
      if (new Date(data.occurredAt).getTime() > Date.now() + 60000)
        throw new AppError(
          422,
          'FUTURE_ADHERENCE',
          'Do not record an actual dose event in the future.',
        );
      if (data.scheduledFor) {
        const schedules = await repo.all(
          'SELECT payload_json FROM medication_schedules WHERE medication_id=? AND user_id=?',
          [data.medicationId, userId],
        );
        const valid = schedules.some((s) => {
          const schedule = JSON.parse(String(s.payload_json)) as FixedSchedule & {
            timezone: string;
          };
          const localDate = dateKey(data.scheduledFor!, schedule.timezone),
            clock = new Intl.DateTimeFormat('en-GB', {
              timeZone: schedule.timezone,
              hour: '2-digit',
              minute: '2-digit',
              hourCycle: 'h23',
            }).format(new Date(data.scheduledFor!));
          return (
            schedule.times.includes(clock) &&
            schedule.daysOfWeek.includes(
              new Date(localDate + 'T12:00:00Z').getUTCDay(),
            ) &&
            (!schedule.startDate || localDate >= schedule.startDate) &&
            (!schedule.endDate || localDate <= schedule.endDate)
          );
        });
        if (!valid)
          throw new AppError(
            422,
            'UNKNOWN_SCHEDULE',
            'This dose time does not match a confirmed prescribed schedule.',
          );
      }
      return medicalRecord(
        await repo.create('medication_logs', data, key, {
          medicationId: data.medicationId,
          documentId: row.document_id as string | null,
          prescriptionId: row.prescription_id as string | null,
        }),
      );
    },
    async saveWork(table: 'test_orders' | 'appointments', input: unknown, key: string) {
      const data = workItemSchema.parse(input);
      await validateCompletion(table, data.completedDocumentId);
      return medicalRecord(await repo.create(table, data, key));
    },
    async updateWork(table: 'test_orders' | 'appointments', id: string, input: unknown) {
      const patch = z
        .object({ revision: z.number().int().nonnegative(), data: workItemSchema })
        .strict()
        .parse(input);
      await validateCompletion(table, patch.data.completedDocumentId);
      const previous = await repo.record(table, id);
      return medicalRecord(
        await repo.update(
          table,
          id,
          { ...JSON.parse(String(previous.payload_json)), ...patch.data },
          patch.revision,
        ),
      );
    },
    async treatment(input: unknown, key: string) {
      return medicalRecord(
        await repo.create('treatment_events', treatmentEventSchema.parse(input), key),
      );
    },
    async timeline(limit: number, p: number, from?: string, to?: string, type?: string) {
      const union = `SELECT 'document:'||r.id AS id,'document' AS type,r.original_filename AS title,NULL AS event_date,r.created_at AS uploaded_at,r.id AS document_id,r.id AS record_id,'Uploaded document (classification may be suggested)' AS source FROM medical_reports r WHERE r.user_id=?
        UNION ALL SELECT 'lab:'||id,'laboratory',marker,coalesce(source_medical_date,substr(measured_at,1,10)),created_at,report_id,id,source_type FROM lab_results WHERE user_id=?
        UNION ALL SELECT 'prescription:'||id,'prescription','Prescription',coalesce(json_extract(corrections_json,'$.prescriptionDate'),json_extract(original_json,'$.metadata.prescriptionDate')),created_at,document_id,id,'User-confirmed prescription; not clinical verification' FROM prescriptions WHERE user_id=? AND state='confirmed'
        ${(['medications', 'test_orders', 'appointments', 'treatment_events'] as const).map((table) => `UNION ALL SELECT '${table}:'||id,'${table}',coalesce(json_extract(payload_json,'$.originalMedicationName'),json_extract(payload_json,'$.title')),coalesce(json_extract(payload_json,'$.date'),json_extract(payload_json,'$.startDate')),created_at,document_id,id,'Recorded data' FROM ${table} WHERE user_id=?`).join('\n')}`;
      // D1 limits terms in each compound SELECT. Group small CTEs rather than
      // loading and merging medical histories in Worker memory.
      const terms = union.split(/\s+UNION ALL\s+/);
      const groups = [terms.slice(0, 3), terms.slice(3, 6), terms.slice(6)];
      const ctes = groups
        .map((group, index) => `part${index} AS (${group.join(' UNION ALL ')})`)
        .join(', ');
      const combined = groups
        .map((_, index) => `SELECT * FROM part${index}`)
        .join(' UNION ALL ');
      const values: unknown[] = Array.from({ length: 7 }, () => userId),
        filters: string[] = [];
      if (from) {
        filters.push('event_date>=?');
        values.push(from);
      }
      if (to) {
        filters.push('event_date<=?');
        values.push(to);
      }
      if (type) {
        filters.push('type=?');
        values.push(type);
      }
      const where = filters.length ? ' WHERE ' + filters.join(' AND ') : '';
      const rows = await repo.all(
        `WITH ${ctes} SELECT * FROM (${combined})${where} ORDER BY coalesce(event_date,substr(uploaded_at,1,10)) DESC,uploaded_at DESC,id DESC LIMIT ? OFFSET ?`,
        [...values, limit + 1, (p - 1) * limit],
      );
      const data: TimelineEntry[] = rows.slice(0, limit).map((r) => ({
        id: String(r.id),
        type: String(r.type),
        title: String(r.title),
        eventDate: r.event_date as string | null,
        uploadedAt: String(r.uploaded_at),
        documentId: r.document_id as string | null,
        recordId: String(r.record_id),
        source: String(r.source),
      }));
      return { data, meta: { limit, page: p, hasMore: rows.length > limit } };
    },
  };
}
