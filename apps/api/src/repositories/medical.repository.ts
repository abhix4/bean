import { AppError, notFound } from '../utils/errors';
export const medicalTables = [
  'medications',
  'medication_schedules',
  'medication_logs',
  'test_orders',
  'appointments',
  'treatment_events',
] as const;
export type MedicalTable = (typeof medicalTables)[number];
export type SqlRow = Record<string, string | number | null>;
export function medicalRepository(db: D1Database, userId: string) {
  const statement = (sql: string, values: unknown[] = []) =>
    db.prepare(sql).bind(...values);
  const all = async (sql: string, values: unknown[] = []) =>
    (await statement(sql, values).all<SqlRow>()).results;
  const one = async (sql: string, values: unknown[] = []) =>
    statement(sql, values).first<SqlRow>();
  const active = `EXISTS (SELECT 1 FROM users WHERE id=? AND deletion_requested_at IS NULL)`;
  const activeValues = [userId];
  async function assertActive() {
    if (
      !(await one('SELECT id FROM users WHERE id=? AND deletion_requested_at IS NULL', [
        userId,
      ]))
    )
      throw new AppError(409, 'ACCOUNT_DELETING', 'Account deletion is in progress.');
  }
  async function ensureDocuments() {
    await statement(
      `INSERT OR IGNORE INTO medical_documents (id,user_id,document_type,type_confirmed,created_at,updated_at)
      SELECT id,user_id,'laboratory_report',1,created_at,updated_at FROM medical_reports WHERE user_id=?`,
      [userId],
    ).run();
  }
  async function document(id: string) {
    await ensureDocuments();
    const row = await one(
      `SELECT d.*,r.original_filename,r.mime_type,r.page_count,r.status AS report_status,r.error_code AS report_error_code,r.data_class
      FROM medical_documents d JOIN medical_reports r ON r.id=d.id WHERE d.id=? AND d.user_id=?`,
      [id, userId],
    );
    if (!row) throw notFound();
    return row;
  }
  async function prescription(id: string) {
    const row = await one('SELECT * FROM prescriptions WHERE id=? AND user_id=?', [
      id,
      userId,
    ]);
    if (!row) throw notFound();
    return row;
  }
  async function record(table: MedicalTable, id: string) {
    const row = await one(`SELECT * FROM ${table} WHERE id=? AND user_id=?`, [
      id,
      userId,
    ]);
    if (!row) throw notFound();
    return row;
  }
  return {
    db,
    userId,
    statement,
    all,
    one,
    assertActive,
    ensureDocuments,
    document,
    prescription,
    record,
    async setType(id: string, type: string, revision: number) {
      await document(id);
      await assertActive();
      const result = await statement(
        `UPDATE medical_documents SET document_type=?,type_confirmed=?,classification_json=CASE WHEN ?='unknown' THEN NULL ELSE classification_json END,revision=revision+1,updated_at=?
        WHERE id=? AND user_id=? AND revision=? AND ${active}
        AND NOT EXISTS (SELECT 1 FROM medical_reports WHERE id=? AND status='processing')`,
        [
          type,
          type === 'unknown' ? 0 : 1,
          type,
          new Date().toISOString(),
          id,
          userId,
          revision,
          ...activeValues,
          id,
        ],
      ).run();
      if (!result.meta.changes)
        throw new AppError(
          409,
          'REVIEW_CONFLICT',
          'The document changed or is processing. Reload and retry.',
        );
      return document(id);
    },
    async listDocuments(limit: number, page: number) {
      await ensureDocuments();
      const rows = await all(
        `SELECT d.*,r.original_filename,r.mime_type,r.page_count,r.status AS report_status,r.error_code AS report_error_code,r.data_class,
        (SELECT p.id FROM prescriptions p WHERE p.document_id=d.id AND p.user_id=d.user_id ORDER BY p.created_at DESC LIMIT 1) AS prescription_id
        FROM medical_documents d JOIN medical_reports r ON d.id=r.id WHERE d.user_id=? ORDER BY d.created_at DESC,d.id DESC LIMIT ? OFFSET ?`,
        [userId, limit, (page - 1) * limit],
      );
      const total = Number(
        (
          await one('SELECT count(*) AS n FROM medical_documents WHERE user_id=?', [
            userId,
          ])
        )?.n ?? 0,
      );
      return { rows, total };
    },
    async list(
      table: MedicalTable,
      limit: number,
      page: number,
      where = '',
      values: unknown[] = [],
    ) {
      const clause = `user_id=?${where ? ' AND ' + where : ''}`;
      const rows = await all(
        `SELECT * FROM ${table} WHERE ${clause} ORDER BY created_at DESC,id DESC LIMIT ? OFFSET ?`,
        [userId, ...values, limit, (page - 1) * limit],
      );
      const total = Number(
        (
          await one(`SELECT count(*) AS n FROM ${table} WHERE ${clause}`, [
            userId,
            ...values,
          ])
        )?.n ?? 0,
      );
      return { rows, total };
    },
    async create(
      table: MedicalTable,
      data: Record<string, unknown>,
      key: string,
      refs: {
        documentId?: string | null;
        prescriptionId?: string | null;
        medicationId?: string;
        itemId?: string;
        id?: string;
      } = {},
    ) {
      await assertActive();
      if (refs.documentId) await document(refs.documentId);
      if (refs.prescriptionId) await prescription(refs.prescriptionId);
      if (refs.medicationId) await record('medications', refs.medicationId);
      const existing = await one(
        `SELECT * FROM ${table} WHERE user_id=? AND idempotency_key=?`,
        [userId, key],
      );
      if (existing) {
        if (existing.payload_json !== JSON.stringify(data))
          throw new AppError(
            409,
            'IDEMPOTENCY_CONFLICT',
            'This retry key belongs to different data.',
          );
        return existing;
      }
      const id = refs.id ?? crypto.randomUUID(),
        now = new Date().toISOString();
      const columns = [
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
        id,
        userId,
        refs.documentId ?? null,
        refs.prescriptionId ?? null,
        JSON.stringify(data),
        key,
        now,
        now,
      ];
      if (table === 'medication_logs' || table === 'medication_schedules') {
        columns.push('medication_id');
        values.push(refs.medicationId);
      }
      if (table === 'medications') {
        columns.push('prescription_item_id');
        values.push(refs.itemId ?? null);
      }
      await statement(
        `INSERT OR IGNORE INTO ${table} (${columns.join(',')}) SELECT ${values.map(() => '?').join(',')} WHERE ${active}`,
        [...values, ...activeValues],
      ).run();
      const row = await one(
        `SELECT * FROM ${table} WHERE user_id=? AND idempotency_key=?`,
        [userId, key],
      );
      if (!row)
        throw new AppError(
          409,
          'WRITE_CONFLICT',
          'The record could not be saved. Retry.',
        );
      if (row.payload_json !== JSON.stringify(data))
        throw new AppError(
          409,
          'IDEMPOTENCY_CONFLICT',
          'This retry key belongs to different data.',
        );
      return row;
    },
    async medicationEntry(key: string) {
      const medication = await one(
        'SELECT * FROM medications WHERE user_id=? AND idempotency_key=?',
        [userId, key + ':medicine'],
      );
      if (!medication) return null;
      const schedule = await one(
        'SELECT * FROM medication_schedules WHERE user_id=? AND idempotency_key=?',
        [userId, key + ':schedule'],
      );
      return { medication, schedule, alreadySaved: true };
    },
    async confirmMedicationEntry(
      medication: Record<string, unknown>,
      schedule: Record<string, unknown> | null,
      key: string,
      timezone: string,
    ) {
      await assertActive();
      const medicationKey = key + ':medicine',
        scheduleKey = key + ':schedule',
        id = crypto.randomUUID(),
        now = new Date().toISOString();
      const medicationJson = JSON.stringify(medication);
      const statements = [
        statement(
          `INSERT OR IGNORE INTO medications (id,user_id,document_id,prescription_id,prescription_item_id,payload_json,idempotency_key,created_at,updated_at)
        SELECT ?,?,NULL,NULL,NULL,?,?,?,? WHERE ${active}`,
          [id, userId, medicationJson, medicationKey, now, now, ...activeValues],
        ),
      ];
      if (schedule)
        statements.push(
          statement(
            `INSERT OR IGNORE INTO medication_schedules (id,user_id,medication_id,document_id,prescription_id,payload_json,idempotency_key,created_at,updated_at)
        SELECT ?,?,m.id,NULL,NULL,?,?,?,? FROM medications m WHERE m.id=? AND m.user_id=? AND m.idempotency_key=? AND ${active}`,
            [
              id,
              userId,
              JSON.stringify({ ...schedule, timezone, medicationId: id }),
              scheduleKey,
              now,
              now,
              id,
              userId,
              medicationKey,
              ...activeValues,
            ],
          ),
        );
      // The schedule uses this attempt's new ID, so a racing retry that loses the
      // unique medication insert cannot append a schedule to an existing entry.
      await db.batch(statements);
      const saved = await one(
        'SELECT * FROM medications WHERE user_id=? AND idempotency_key=?',
        [userId, medicationKey],
      );
      if (!saved)
        throw new AppError(
          409,
          'WRITE_CONFLICT',
          'This entry could not be saved. Retry.',
        );
      const savedSchedule = await one(
        'SELECT * FROM medication_schedules WHERE user_id=? AND idempotency_key=?',
        [userId, scheduleKey],
      );
      const savedData = savedSchedule
        ? JSON.parse(String(savedSchedule.payload_json))
        : null;
      const expected = schedule
        ? JSON.stringify({
            ...schedule,
            timezone: savedData?.timezone ?? timezone,
            medicationId: String(saved.id),
          })
        : null;
      if (
        saved.payload_json !== medicationJson ||
        (savedSchedule ? String(savedSchedule.payload_json) : null) !== expected
      )
        throw new AppError(
          409,
          'IDEMPOTENCY_CONFLICT',
          'This card was already saved with different details. Use Records to review the existing entry.',
        );
      return {
        medication: saved,
        schedule: savedSchedule,
        alreadySaved: String(saved.id) !== id,
      };
    },
    async update(
      table: MedicalTable,
      id: string,
      data: Record<string, unknown>,
      revision: number,
    ) {
      await record(table, id);
      await assertActive();
      const result = await statement(
        `UPDATE ${table} SET payload_json=?,revision=revision+1,updated_at=? WHERE id=? AND user_id=? AND revision=? AND ${active}`,
        [
          JSON.stringify(data),
          new Date().toISOString(),
          id,
          userId,
          revision,
          ...activeValues,
        ],
      ).run();
      if (!result.meta.changes)
        throw new AppError(
          409,
          'REVIEW_CONFLICT',
          'The record changed. Reload before editing.',
        );
      return record(table, id);
    },
  };
}
