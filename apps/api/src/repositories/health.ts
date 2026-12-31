import { drizzle } from 'drizzle-orm/d1';
import {
  and,
  eq,
  desc,
  asc,
  gte,
  lt,
  count,
  sql,
  getTableColumns,
  isNull,
} from 'drizzle-orm';
import * as s from '../db/schema';
import { notFound } from '../utils/errors';
import type {
  Kind,
  HealthRecord,
  HistoryFilter,
  Profile,
  OnboardingDetails,
} from '../../../../packages/shared/src';
const tables = {
  fluids: s.fluidLogs,
  urine: s.urineLogs,
  'blood-pressure': s.bloodPressureLogs,
  labs: s.labResults,
  logs: s.healthLogs,
};
export function repository(binding: D1Database, userId: string) {
  const db = drizzle(binding);
  const condition = (kind: Kind, filter: HistoryFilter = {}) => {
    const t = tables[kind];
    return and(
      eq(t.userId, userId),
      filter.from ? gte(t.measuredAt, new Date(filter.from).toISOString()) : undefined,
      filter.to ? lt(t.measuredAt, new Date(filter.to).toISOString()) : undefined,
      kind === 'labs' && filter.marker
        ? eq(s.labResults.marker, filter.marker)
        : undefined,
      kind === 'labs' && filter.unit !== undefined
        ? eq(s.labResults.unit, filter.unit)
        : undefined,
    );
  };
  async function ensureProfile(name = 'Friend', timezone = 'UTC') {
    const now = new Date().toISOString();
    await db.batch([
      db
        .insert(s.users)
        .values({ id: userId, name, timezone, createdAt: now, updatedAt: now })
        .onConflictDoNothing(),
      db
        .insert(s.healthProfiles)
        .values({ id: userId, userId, updatedAt: now })
        .onConflictDoNothing(),
    ]);
  }
  return {
    async list(kind: Kind, filter: HistoryFilter = {}): Promise<HealthRecord[]> {
      const t = tables[kind];
      const sort = filter.order === 'asc' ? asc : desc;
      const query = db
        .select()
        .from(t)
        .where(condition(kind, filter))
        .orderBy(sort(t.measuredAt), sort(t.createdAt), sort(t.id));
      return filter.limit
        ? query.limit(filter.limit).offset(((filter.page ?? 1) - 1) * filter.limit)
        : query;
    },
    async count(kind: Kind, filter: HistoryFilter = {}) {
      const [row] = await db
        .select({ count: count() })
        .from(tables[kind])
        .where(condition(kind, filter));
      return row.count;
    },
    async get(kind: Kind, id: string): Promise<HealthRecord | undefined> {
      const t = tables[kind];
      const [row] = await db
        .select()
        .from(t)
        .where(and(eq(t.userId, userId), eq(t.id, id)));
      return row;
    },
    async insert(
      kind: Kind,
      data: Record<string, unknown>,
      key: string,
    ): Promise<HealthRecord | undefined> {
      const t = tables[kind];
      const [inserted] = await db
        .insert(t)
        .values({
          ...data,
          id: crypto.randomUUID(),
          userId,
          createdAt: new Date().toISOString(),
          idempotencyKey: key,
        } as typeof t.$inferInsert)
        .onConflictDoNothing({ target: [t.userId, t.idempotencyKey] })
        .returning();
      if (inserted) return inserted;
      return db
        .select()
        .from(t)
        .where(and(eq(t.userId, userId), eq(t.idempotencyKey, key)))
        .get();
    },
    async update(
      kind: Kind,
      id: string,
      data: Record<string, unknown>,
      previous: Record<string, unknown>,
    ): Promise<HealthRecord | undefined> {
      const t = tables[kind];
      // Validation spans multiple fields (e.g. marker and unit). Only apply
      // the merged PATCH to the exact set of values we validated against.
      const unchanged = Object.entries(getTableColumns(t))
        .filter(([key]) => Object.hasOwn(previous, key))
        .map(([key, column]) =>
          previous[key] === null ? isNull(column) : eq(column, previous[key]),
        );
      const [updated] = await db
        .update(t)
        .set(data)
        .where(and(eq(t.userId, userId), eq(t.id, id), ...unchanged))
        .returning();
      return updated;
    },
    async latestLabs(filter: HistoryFilter) {
      const t = s.labResults;
      // Rank only matching rows and materialize full records (including
      // notes and provenance) only for the winning ID in each group.
      const ranked = db
        .select({
          id: t.id,
          position: sql<number>`row_number() over (
            partition by ${t.marker}, ${t.unit}
            order by ${t.measuredAt} desc, ${t.createdAt} desc, ${t.id} desc
          )`.as('position'),
        })
        .from(t)
        .where(condition('labs', filter))
        .as('ranked');
      const sort = filter.order === 'asc' ? asc : desc;
      return db
        .select(getTableColumns(t))
        .from(t)
        .innerJoin(ranked, eq(t.id, ranked.id))
        .where(and(eq(t.userId, userId), eq(ranked.position, 1)))
        .orderBy(sort(t.measuredAt), sort(t.createdAt), sort(t.id));
    },
    async bloodPressureStats(filter: HistoryFilter) {
      const t = s.bloodPressureLogs;
      const [row] = await db
        .select({
          count: count(),
          systolic: sql<number | null>`avg(${t.systolic})`,
          diastolic: sql<number | null>`avg(${t.diastolic})`,
        })
        .from(t)
        .where(condition('blood-pressure', filter));
      return row;
    },
    async writeConfirmedLabs(reportId: string, token: string, rows: ConfirmedLab[]) {
      if (rows.length) {
        const now = new Date().toISOString();
        // A single bound JSON array keeps even a 200-row selection below
        // D1's parameter limit. Both statements commit or roll back together.
        const entries = JSON.stringify(
          rows.map((row) => ({ ...row, id: crypto.randomUUID() })),
        );
        const lease = `r.id=? AND r.user_id=? AND r.confirm_token=? AND r.confirm_expires_at>=?
          AND r.storage_state='stored' AND u.deletion_requested_at IS NULL`;
        const args = [reportId, userId, token, now];
        await binding.batch([
          binding
            .prepare(
              `INSERT INTO lab_results
            (id,user_id,marker,value,unit,measured_at,notes,created_at,idempotency_key,
             source_type,report_id,report_extraction_id,report_page,specimen_type,source_medical_date)
            SELECT j.value->>'id',r.user_id,j.value->>'marker',j.value->>'value',j.value->>'unit',
              j.value->>'measuredAt',j.value->>'notes',?,'report-import:' || e.id,
              'report',r.id,e.id,j.value->>'sourcePage',j.value->>'specimenType',j.value->>'sourceMedicalDate'
            FROM json_each(?) j
            JOIN report_extractions e ON e.id=j.value->>'extractionId'
            JOIN medical_reports r ON r.id=e.report_id AND r.user_id=e.user_id
            JOIN users u ON u.id=r.user_id
            WHERE ${lease} AND e.run_version=r.run_version AND e.review_status IN ('accepted','corrected')
              AND e.confirmed_lab_result_id IS NULL`,
            )
            .bind(now, entries, ...args),
          binding
            .prepare(
              `UPDATE report_extractions AS e
            SET confirmed_lab_result_id=l.id,updated_at=?
            FROM lab_results l JOIN medical_reports r ON r.id=l.report_id AND r.user_id=l.user_id
            JOIN users u ON u.id=r.user_id
            WHERE ${lease} AND e.user_id=r.user_id AND e.report_id=r.id AND e.run_version=r.run_version
              AND e.id=l.report_extraction_id AND e.confirmed_lab_result_id IS NULL
              AND l.id IN (SELECT value->>'id' FROM json_each(?))`,
            )
            .bind(now, ...args, entries),
        ]);
      }
      // Read by provenance, never by a client-supplied idempotency key.
      return db
        .select()
        .from(s.labResults)
        .where(and(eq(s.labResults.userId, userId), eq(s.labResults.reportId, reportId)));
    },
    async remove(kind: Kind, id: string) {
      const t = tables[kind];
      const [row] = await db
        .delete(t)
        .where(and(eq(t.userId, userId), eq(t.id, id)))
        .returning({ id: t.id });
      return row?.id;
    },
    async profile() {
      const row = await db
        .select({ ...getTableColumns(s.users), ...getTableColumns(s.healthProfiles) })
        .from(s.users)
        .innerJoin(s.healthProfiles, eq(s.healthProfiles.userId, s.users.id))
        .where(eq(s.users.id, userId))
        .get();
      if (!row) throw notFound();
      return row;
    },
    async saveProfile(data: Partial<Omit<Profile, 'onboardingCompletedAt'>>) {
      const now = new Date().toISOString();
      const { name, timezone, ...details } = data;
      await db.batch([
        db
          .update(s.users)
          .set({ name, timezone, updatedAt: now })
          .where(eq(s.users.id, userId)),
        db
          .update(s.healthProfiles)
          .set({ ...details, updatedAt: now })
          .where(eq(s.healthProfiles.userId, userId)),
      ]);
    },
    async completeOnboarding(data: OnboardingDetails) {
      const now = new Date().toISOString();
      const { name, timezone, ...details } = data;
      await db.batch([
        db
          .update(s.users)
          .set({ name, timezone, updatedAt: now })
          .where(
            and(
              eq(s.users.id, userId),
              sql`exists (select 1 from ${s.healthProfiles}
              where ${s.healthProfiles.userId} = ${userId}
              and ${s.healthProfiles.onboardingCompletedAt} is null)`,
            ),
          ),
        db
          .update(s.healthProfiles)
          .set({ ...details, onboardingCompletedAt: now, updatedAt: now })
          .where(
            and(
              eq(s.healthProfiles.userId, userId),
              sql`${s.healthProfiles.onboardingCompletedAt} is null`,
            ),
          ),
      ]);
    },
    async removeProfile() {
      await db.delete(s.users).where(eq(s.users.id, userId));
    },
    ensureProfile,
    async ensureActiveProfile(name = 'Friend', timezone = 'UTC') {
      // Most requests already have both rows. Do not run two inserts or
      // deserialize the patient's medical history just to check account state.
      const state = () =>
        db
          .select({ deletionRequestedAt: s.users.deletionRequestedAt })
          .from(s.users)
          .innerJoin(s.healthProfiles, eq(s.healthProfiles.userId, s.users.id))
          .where(eq(s.users.id, userId))
          .get();
      const existing = await state();
      if (existing) return existing;
      await ensureProfile(name, timezone);
      const created = await state();
      if (!created) throw notFound();
      return created;
    },
    db,
    userId,
  };
}
export type Repository = ReturnType<typeof repository>;

export type ReportProvenance = {
  extractionId: string;
  sourcePage: number | null;
  specimenType: string | null;
  sourceMedicalDate: string | null;
};
type ConfirmedLab = ReportProvenance &
  Pick<
    typeof s.labResults.$inferSelect,
    'marker' | 'value' | 'unit' | 'measuredAt' | 'notes'
  >;
