import { prepareMedicationDraft } from './medication-entry';
import { tool } from 'ai';
import { z } from 'zod';
import { medicalService } from '../services/documents/medical.service';
import { medicalRepository } from '../repositories/medical.repository';
import { type AgentToolResult } from '../../../../packages/shared/src/agent';
import { medicalToolResultSchema } from '../../../../packages/shared/src/medical';
import {
  sourceFor,
  measurementTime,
  ClarificationNeeded,
  type AgentContext,
} from './context';
const labelField = (field: string) => field.replace(/([A-Z])/g, ' $1').toLowerCase();
type View = z.infer<typeof medicalToolResultSchema>['view'];
type Card = z.infer<typeof medicalToolResultSchema>['records'][number];
const paging = z
  .object({
    page: z.number().int().min(1).max(10000).default(1),
    limit: z.number().int().min(1).max(50).default(20),
  })
  .strict();
export function medicalTools(
  ctx: AgentContext,
  run: (action: () => Promise<AgentToolResult>) => Promise<AgentToolResult>,
) {
  const s = medicalService(ctx.db, ctx.userId),
    repo = medicalRepository(ctx.db, ctx.userId);
  const result = (
    view: View,
    title: string,
    records: Card[],
    page = 1,
    hasMore = false,
    saved?: boolean,
  ) => ({
    kind: 'medical' as const,
    view,
    title,
    records,
    page,
    hasMore,
    ...(saved === undefined ? {} : { saved }),
  });
  const records = (data: { id: string; data: Record<string, unknown> }[]): Card[] =>
    data.map((r) => ({
      id: r.id,
      title: String(
        r.data.originalMedicationName ??
          r.data.title ??
          r.data.status ??
          'Recorded entry',
      ),
      detail: [
        r.data.strength,
        r.data.strengthUnit,
        r.data.dosageAmount,
        r.data.dosageUnit,
        r.data.frequency,
        r.data.originalInstructions,
        r.data.status,
        r.data.notes,
        r.data.sideEffects,
        r.data.sourceExcerpt
          ? 'Source page ' +
            String(r.data.sourcePage ?? '?') +
            ': ' +
            String(r.data.sourceExcerpt)
          : null,
      ]
        .filter(Boolean)
        .join(' · '),
      date: (r.data.date ?? r.data.startDate ?? r.data.occurredAt ?? null) as
        string | null,
    }));
  return {
    prepareMedicationEntry: tool({
      description:
        'Prepare an UNSAVED medication review card from an explicit user request to add/record a medicine. This does not prescribe or change treatment. Use the exact name and sourceIndex; the server preserves only stated strength, dose and timing. Never claim saved. Strength is not automatically a per-dose amount. The user reviews missing details and explicitly saves the card.',
      inputSchema: z
        .object({
          sourceIndex: z.number().int().min(0).max(31),
          medicationName: z.string().trim().min(1).max(200),
        })
        .strict(),
      execute: (input) =>
        run(async () =>
          prepareMedicationDraft(ctx, input.sourceIndex, input.medicationName),
        ),
    }),
    getMedicalDocuments: tool({
      description:
        'List owned medical document metadata and suggested classifications only. Does not read private originals or unconfirmed extracted health facts.',
      inputSchema: paging,
      execute: (q) =>
        run(async () => {
          const p = await repo.listDocuments(q.limit, q.page);
          return result(
            'documents',
            'Medical documents',
            p.rows.map((r) => ({
              id: String(r.id),
              title: String(r.original_filename),
              detail:
                String(r.document_type) +
                ' · classification is ' +
                (r.type_confirmed ? 'user selected' : 'suggested'),
              date: String(r.created_at),
            })),
            q.page,
            q.page * q.limit < p.total,
          );
        }),
    }),
    getPrescriptions: tool({
      description:
        'Read user-confirmed historical prescriptions. Recorded diagnoses are source text, not independent diagnoses.',
      inputSchema: paging,
      execute: (q) =>
        run(async () => {
          const p = await s.listPrescriptions(q.limit, q.page);
          return result(
            'prescriptions',
            'Confirmed prescriptions',
            p.data.map((r) => ({
              id: r.id,
              title: r.metadata.doctorName ?? 'Prescription',
              detail: r.items
                .filter((i) => i.confirmed)
                .map((i) =>
                  [i.effective.originalMedicationName, i.effective.originalInstructions]
                    .filter(Boolean)
                    .join(': '),
                )
                .join('; '),
              date: r.metadata.prescriptionDate,
            })),
            q.page,
            p.meta.hasMore,
          );
        }),
    }),
    getLatestPrescription: tool({
      description:
        'Read the latest dated, user-confirmed prescription; documents with no medical date are identified as undated, not assumed latest clinically.',
      inputSchema: z.object({}).strict(),
      execute: () =>
        run(async () => {
          const row = await repo.one(
            "SELECT id FROM prescriptions WHERE user_id=? AND state='confirmed' ORDER BY coalesce(json_extract(corrections_json,'$.prescriptionDate'),json_extract(original_json,'$.metadata.prescriptionDate')) DESC,created_at DESC LIMIT 1",
            [ctx.userId],
          );
          if (!row) return result('prescriptions', 'No confirmed prescriptions', []);
          const rx = await s.prescription(String(row.id), false);
          return result('prescriptions', 'Latest dated confirmed prescription', [
            {
              id: rx.id,
              title: rx.metadata.doctorName ?? 'Prescription',
              detail: rx.items
                .filter((i) => i.confirmed)
                .map((i) =>
                  [i.effective.originalMedicationName, i.effective.originalInstructions]
                    .filter(Boolean)
                    .join(': '),
                )
                .join('; '),
              date: rx.metadata.prescriptionDate,
            },
          ]);
        }),
    }),
    comparePrescriptions: tool({
      description:
        'Compare two confirmed prescriptions using exact recorded medication names. Not listed does not mean discontinued; never changes medications.',
      inputSchema: paging
        .extend({ leftId: z.string().uuid(), rightId: z.string().uuid() })
        .strict(),
      execute: (q) =>
        run(async () => {
          const value = await s.compare(q.leftId, q.rightId);
          const cards = [
            ...value.changes.map((r, index) => ({
              id: 'change-' + index,
              title: r.name ?? 'Unnamed',
              detail:
                r.change +
                (r.fields.length
                  ? ' · ' +
                    r.fields
                      .map(
                        (field) =>
                          labelField(field) +
                          ': ' +
                          String(r.before?.[field] ?? 'not recorded') +
                          ' → ' +
                          String(r.after[field] ?? 'not recorded'),
                      )
                      .join('; ')
                  : ''),
              date: null,
            })),
            ...value.notListed.map((name, index) => ({
              id: 'absent-' + index,
              title: name ?? 'Unnamed',
              detail:
                'Not listed in the other prescription; discontinuation is not inferred.',
              date: null,
            })),
          ];
          return result(
            'comparison',
            value.notice,
            cards.slice((q.page - 1) * q.limit, q.page * q.limit),
            q.page,
            cards.length > q.page * q.limit,
          );
        }),
    }),
    getCurrentMedications: tool({
      description:
        'Read user-confirmed or manually recorded active medications. Does not imply doses were taken.',
      inputSchema: paging,
      execute: (q) =>
        run(async () => {
          const p = await s.medications(q.limit, q.page, 'active');
          return result(
            'medications',
            'Current medication records',
            records(p.data),
            q.page,
            p.meta.hasMore,
          );
        }),
    }),
    getMedicationHistory: tool({
      description:
        'Read current and historical medication records without reconciling or changing treatment.',
      inputSchema: paging,
      execute: (q) =>
        run(async () => {
          const p = await s.medications(q.limit, q.page);
          return result(
            'medications',
            'Medication history',
            records(p.data),
            q.page,
            p.meta.hasMore,
          );
        }),
    }),
    getMedicationSchedule: tool({
      description:
        'Read explicitly user-verified fixed medication schedules for a local date. No schedule means unknown, not no prescribed dose.',
      inputSchema: paging.extend({ date: z.iso.date().optional() }).strict(),
      execute: (q) =>
        run(async () => {
          const p = await s.schedule(q.date ?? ctx.today, q.limit, q.page);
          return result(
            'schedule',
            'Confirmed prescribed schedule · ' + p.date,
            p.data.map((r) => ({
              id: r.id,
              title: String(r.medication.originalMedicationName),
              detail:
                (r.data.times as string[]).join(', ') +
                ' · ' +
                String(r.data.timezone) +
                ' · ' +
                String(r.medication.originalInstructions ?? ''),
              date: p.date,
            })),
            q.page,
            p.meta.hasMore,
          );
        }),
    }),
    logMedicationAdherence: tool({
      description:
        'Log ONLY an explicitly stated taken, missed or skipped event for an existing medication identified by exact recorded name. Use sourceIndex. Never infer adherence, future doses, side effects or missing dose events.',
      inputSchema: z
        .object({
          medicationId: z.string().uuid(),
          sourceIndex: z.number().int().min(0).max(31),
          status: z.enum(['taken', 'missed', 'skipped']),
          sideEffects: z.string().max(2000).default(''),
        })
        .strict(),
      execute: (q) =>
        run(async () => {
          const source = sourceFor(ctx, q.sourceIndex),
            row = await repo.record('medications', q.medicationId),
            medication = JSON.parse(String(row.payload_json));
          const word =
            q.status === 'taken'
              ? /\b(took|taken)\b/i
              : q.status === 'missed'
                ? /\bmissed\b/i
                : /\bskipped\b/i;
          if (
            !word.test(source) ||
            !source
              .toLowerCase()
              .includes(String(medication.originalMedicationName).toLowerCase()) ||
            (q.sideEffects && !source.includes(q.sideEffects))
          )
            throw new ClarificationNeeded(
              'State the exact medication name and whether you took, missed or skipped it.',
            );
          const saved = await s.logAdherence(
            {
              medicationId: q.medicationId,
              status: q.status,
              occurredAt: measurementTime(source, ctx),
              scheduledFor: null,
              notes: source,
              sideEffects: q.sideEffects,
            },
            `agent-adherence:${ctx.requestId}:${q.sourceIndex}`,
          );
          return result(
            'adherence',
            'Adherence recorded',
            records([saved]),
            1,
            false,
            true,
          );
        }),
    }),
    getMedicationAdherence: tool({
      description:
        'Read explicit adherence events, including patient-reported side effects. Unrecorded doses remain unknown, never automatically missed.',
      inputSchema: paging.extend({ medicationId: z.string().uuid().optional() }).strict(),
      execute: (q) =>
        run(async () => {
          const p = await s.page(
            'medication_logs',
            q.limit,
            q.page,
            q.medicationId ? 'medication_id=?' : '',
            q.medicationId ? [q.medicationId] : [],
          );
          return result(
            'adherence',
            'Recorded adherence events',
            records(p.data),
            q.page,
            p.meta.hasMore,
          );
        }),
    }),
    getRecommendedTests: tool({
      description:
        'Read doctor-recommended or manually recorded tests with explicitly recorded dates or original intervals.',
      inputSchema: paging,
      execute: (q) =>
        run(async () => {
          const p = await s.page('test_orders', q.limit, q.page);
          return result(
            'tests',
            'Recommended tests',
            records(p.data),
            q.page,
            p.meta.hasMore,
          );
        }),
    }),
    getUpcomingAppointments: tool({
      description:
        'Read pending appointments with recorded dates from today onward. Undated appointments stay unknown.',
      inputSchema: paging,
      execute: (q) =>
        run(async () => {
          const p = await s.page(
            'appointments',
            q.limit,
            q.page,
            "json_extract(payload_json,'$.status')='pending' AND json_extract(payload_json,'$.date')>=?",
            [ctx.today],
          );
          return result(
            'appointments',
            'Upcoming appointments',
            records(p.data),
            q.page,
            p.meta.hasMore,
          );
        }),
    }),
    getMedicalTimeline: tool({
      description:
        'Read an index of owned medical timeline events. Contains event titles/dates, not lab values or full clinical history. For a medical-history summary also retrieve profile, latest labs, medications and blood pressure, then explain the recorded facts in prose. Distinguish event date from upload date; document classifications are suggestions. Confirmed records only for clinical entries.',
      inputSchema: paging
        .extend({ from: z.iso.date().optional(), to: z.iso.date().optional() })
        .strict(),
      execute: (q) =>
        run(async () => {
          const p = await s.timeline(q.limit, q.page, q.from, q.to);
          return result(
            'timeline',
            'Medical timeline',
            p.data.map((r) => ({
              id: r.id,
              title: r.title,
              detail:
                r.source +
                (r.eventDate
                  ? ''
                  : ' · event date not recorded; uploaded ' + r.uploadedAt),
              date: r.eventDate,
            })),
            q.page,
            p.meta.hasMore,
          );
        }),
    }),
  };
}
