import { medicationDraftSchema } from './medication-entry';
import { medicalToolResultSchema } from './medical';
import { z } from 'zod';
export const agentStatuses = ['running', 'completed', 'interrupted', 'failed'] as const;
export type AgentStatus = (typeof agentStatuses)[number];
export type AgentMetadata = { requestId: string; status: AgentStatus };
export const chatRequestSchema = z
  .object({
    conversationId: z.string().uuid(),
    requestId: z.string().uuid(),
    text: z.string().trim().min(1).max(4000),
    consent: z.literal(true),
  })
  .strict();
const record = z.object({
  id: z.string(),
  measuredAt: z.string(),
  createdAt: z.string(),
  amountMl: z.number().optional(),
  fluidType: z.string().optional(),
  volumeMl: z.number().nullable().optional(),
  systolic: z.number().optional(),
  diastolic: z.number().optional(),
  marker: z.string().optional(),
  value: z.number().optional(),
  unit: z.string().optional(),
  description: z.string().optional(),
  intensity: z.number().nullable().optional(),
  location: z.string().nullable().optional(),
  duration: z.string().nullable().optional(),
  notes: z.string().optional(),
  sourceType: z.string().optional(),
  reportId: z.string().nullable().optional(),
  reportExtractionId: z.string().nullable().optional(),
  reportPage: z.number().nullable().optional(),
  specimenType: z.string().nullable().optional(),
});
const day = z.object({
  date: z.string(),
  fluidTotal: z.number().nullable(),
  fluidEntries: z.number(),
  urinationCount: z.number().nullable(),
  urineOutput: z.number().nullable(),
});
export const fluidResultSchema = z.object({
  kind: z.literal('fluids'),
  date: z.string(),
  totalMl: z.number().nullable(),
  entryCount: z.number(),
  comparison: z
    .object({
      date: z.string(),
      totalMl: z.number().nullable(),
      entryCount: z.number(),
      differenceMl: z.number().nullable(),
    })
    .optional(),
});
export type FluidToolResult = z.infer<typeof fluidResultSchema>;

export const toolResultSchema = z.discriminatedUnion('kind', [
  medicalToolResultSchema,
  medicationDraftSchema,
  z.object({
    kind: z.literal('log'),
    record,
    category: z.enum(['fluids', 'urine', 'blood-pressure', 'labs', 'logs']),
    saved: z.literal(true),
  }),
  fluidResultSchema,
  z.object({
    kind: z.literal('urination'),
    date: z.string(),
    frequency: z.number().nullable(),
    recordedOutputMl: z.number().nullable(),
    entryCount: z.number(),
  }),
  z.object({
    kind: z.literal('history'),
    category: z.enum(['fluids', 'urine', 'blood-pressure', 'labs', 'logs']),
    records: z.array(record),
    page: z.number(),
    hasMore: z.boolean(),
  }),
  z.object({
    kind: z.literal('labs'),
    page: z.number().optional(),
    hasMore: z.boolean().optional(),
    groups: z.array(
      z.object({ marker: z.string(), unit: z.string(), records: z.array(record) }),
    ),
  }),
  z.object({ kind: z.literal('latest-blood-pressure'), record: record.nullable() }),
  z.object({
    kind: z.enum(['daily-summary', 'weekly-summary']),
    days: z.array(day),
    fluidTotal: z.number().nullable(),
    urineOutput: z.number().nullable(),
    urinationCount: z.number().nullable(),
    latestBloodPressure: record.nullable(),
    latestLabs: z.array(record),
    timezone: z.string(),
  }),
  z.object({
    kind: z.literal('profile'),
    name: z.string(),
    timezone: z.string(),
    preferredLanguage: z.string(),
    medicalHistory: z.string(),
    prescribedFluidTargetMl: z.number().nullable(),
  }),
  z.object({
    kind: z.enum(['error', 'clarification']),
    code: z.string(),
    message: z.string(),
  }),
]);
export type AgentToolResult = z.infer<typeof toolResultSchema>;
