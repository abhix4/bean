import { drizzle } from 'drizzle-orm/d1';
import { and, eq, desc, asc, gte, lt, count, sql, getTableColumns } from 'drizzle-orm';
import * as s from '../db/schema';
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
      kind === 'labs' && filter.unit ? eq(s.labResults.unit, filter.unit) : undefined,
    );
  };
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
    async byKey(kind: Kind, key: string) {
      const t = tables[kind];
      const [row] = await db
        .select()
        .from(t)
        .where(and(eq(t.userId, userId), eq(t.idempotencyKey, key)));
      return row;
    },
    async write(kind: Kind, data: Record<string, unknown>, key: string, id?: string) {
      const t = tables[kind];
      if (id) {
        const [updated] = await db
          .update(t)
          .set(data)
          .where(and(eq(t.userId, userId), eq(t.id, id)))
          .returning({ id: t.id });
        return updated?.id;
      }
      await db
        .insert(t)
        .values({
          ...data,
          id: crypto.randomUUID(),
          userId,
          createdAt: new Date().toISOString(),
          idempotencyKey: key,
        } as typeof t.$inferInsert)
        .onConflictDoNothing({ target: [t.userId, t.idempotencyKey] });
      const [row] = await db
        .select()
        .from(t)
        .where(and(eq(t.userId, userId), eq(t.idempotencyKey, key)));
      return row?.id;
    },
    async writeConfirmedLab(
      data: {
        marker: string;
        value: number;
        unit: string;
        measuredAt: string;
        notes: string;
      },
      key: string,
      source: ReportProvenance,
    ) {
      const id = crypto.randomUUID(),
        now = new Date().toISOString();
      const entry = {
        id,
        userId,
        ...data,
        createdAt: now,
        idempotencyKey: key,
        sourceType: 'report',
        reportId: source.reportId,
        reportExtractionId: source.extractionId,
        reportPage: source.sourcePage,
        specimenType: source.specimenType,
        sourceMedicalDate: source.sourceMedicalDate ?? null,
      };
      const values = Object.keys(getTableColumns(s.labResults)).map(
        (k) => entry[k as keyof typeof entry] ?? null,
      );
      const eligible = sql`e.id=${source.extractionId} and e.report_id=${source.reportId} and e.user_id=${userId} and r.user_id=${userId} and e.run_version=r.run_version and e.review_status in ('accepted','corrected') and e.confirmed_lab_result_id is null and r.storage_state='stored' and r.confirm_token=${source.confirmationToken} and r.confirm_expires_at>=${now} and u.deletion_requested_at is null`;
      await db.batch([
        db
          .insert(s.labResults)
          .select(
            sql`select ${sql.join(
              values.map((v) => sql`${v}`),
              sql`, `,
            )} from report_extractions e join medical_reports r on r.id=e.report_id join users u on u.id=r.user_id where ${eligible}`,
          )
          .onConflictDoNothing({
            target: [s.labResults.userId, s.labResults.idempotencyKey],
          }),
        db
          .update(s.reportExtractions)
          .set({
            confirmedLabResultId: sql`(select id from lab_results where user_id=${userId} and idempotency_key=${key} and report_extraction_id=${source.extractionId})`,
            updatedAt: now,
          })
          .where(
            and(
              eq(s.reportExtractions.id, source.extractionId),
              eq(s.reportExtractions.reportId, source.reportId),
              eq(s.reportExtractions.userId, userId),
              sql`confirmed_lab_result_id is null`,
              sql`exists(select 1 from medical_reports where id=${source.reportId} and user_id=${userId} and confirm_token=${source.confirmationToken} and storage_state='stored')`,
            ),
          ),
      ]);
      const [row] = await db
        .select()
        .from(s.labResults)
        .where(
          and(eq(s.labResults.userId, userId), eq(s.labResults.idempotencyKey, key)),
        );
      return row;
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
      const [u] = await db.select().from(s.users).where(eq(s.users.id, userId));
      const [p] = await db
        .select()
        .from(s.healthProfiles)
        .where(eq(s.healthProfiles.userId, userId));
      return { ...u, ...p };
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
    async ensureProfile(name = 'Friend', timezone = 'UTC') {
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
    },
    db,
    userId,
  };
}
export type Repository = ReturnType<typeof repository>;

export type ReportProvenance = {
  reportId: string;
  extractionId: string;
  sourcePage: number | null;
  specimenType: string | null;
  confirmationToken: string;
  sourceMedicalDate?: string | null;
};
