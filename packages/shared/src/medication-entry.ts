import { z } from 'zod';
import { medicationInputSchema, fixedScheduleSchema } from './medical';
export const medicationEntrySchema = z
  .object({
    medication: medicationInputSchema,
    schedule: fixedScheduleSchema.nullable(),
    timezone: z.string().min(1).max(100),
    confirm: z.literal(true),
  })
  .strict();
export const medicationDraftSchema = z
  .object({
    kind: z.literal('medication-draft'),
    draftId: z.string().max(160),
    medication: medicationInputSchema,
    times: z.array(z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)).max(12),
    daily: z.boolean(),
    timezone: z.string().max(100),
    sourceText: z.string().max(4000),
    saved: z.literal(false),
  })
  .strict();
export type MedicationDraft = z.infer<typeof medicationDraftSchema>;
