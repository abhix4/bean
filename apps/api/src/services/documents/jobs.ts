import { z } from 'zod';
const previousReportStatus = z.enum([
  'uploaded',
  'failed',
  'review_required',
  'completed',
]);
export const documentJobSchema = z.discriminatedUnion('kind', [
  z
    .object({
      kind: z.literal('report_extraction'),
      userId: z.string().min(1).max(200),
      reportId: z.string().uuid(),
      token: z.string().uuid(),
    })
    .strict(),
  z
    .object({
      kind: z.literal('document_classification'),
      userId: z.string().min(1).max(200),
      documentId: z.string().uuid(),
      token: z.string().uuid(),
      previousReportStatus,
    })
    .strict(),
  z
    .object({
      kind: z.literal('document_prescription'),
      userId: z.string().min(1).max(200),
      documentId: z.string().uuid(),
      token: z.string().uuid(),
      previousReportStatus,
    })
    .strict(),
]);
export type DocumentJob = z.infer<typeof documentJobSchema>;
