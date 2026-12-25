import { z } from 'zod';
export const documentTypes = [
  'laboratory_report',
  'prescription',
  'biopsy_report',
  'consultation_note',
  'discharge_summary',
  'other',
  'unknown',
] as const;
export const documentTypeSchema = z.enum(documentTypes);
const text = z.string().max(2000).nullable();
const date = z.iso.date().nullable();
export const evidenceSchema = z
  .object({
    sourcePage: z.number().int().min(1).max(200).nullable(),
    sourceExcerpt: z.string().max(1200).nullable(),
  })
  .strict();
export const classificationSchema = z
  .object({
    documentType: documentTypeSchema,
    additionalTypes: z.array(documentTypeSchema).max(6),
    pages: z
      .array(
        z
          .object({
            type: documentTypeSchema,
            from: z.number().int().positive(),
            to: z.number().int().positive(),
            evidence: z.string().max(1200),
          })
          .strict(),
      )
      .max(100),
    evidence: z.string().max(2000),
    warnings: z.array(z.string().max(300)).max(20),
    requiresClarification: z.boolean(),
  })
  .strict();
export const medicationFieldsSchema = z
  .object({
    documentedAction: z.enum(['start', 'continue', 'change', 'stop']).nullable(),
    originalMedicationName: z.string().max(200).nullable(),
    brandName: z.string().max(200).nullable(),
    genericName: z.string().max(200).nullable(),
    strength: text,
    strengthUnit: text,
    dosageAmount: text,
    dosageUnit: text,
    route: text,
    frequency: text,
    timing: text,
    foodInstructions: text,
    duration: text,
    startDate: date,
    endDate: date,
    asNeededInstructions: text,
    taperingInstructions: text,
    originalInstructions: text,
    ...evidenceSchema.shape,
  })
  .strict();
export const investigationSchema = z
  .object({
    originalTestName: z.string().min(1).max(200),
    normalizedTestName: text,
    recommendedDate: date,
    interval: text,
    originalInstructions: text,
    ...evidenceSchema.shape,
  })
  .strict();
export const prescriptionMetadataSchema = z
  .object({
    prescriptionDate: date,
    doctorName: text,
    specialization: text,
    registrationNumber: text,
    hospital: text,
    department: text,
    recordedDiagnoses: z.array(z.string().max(1000)).max(30),
    clinicalObservations: text,
    followUpDate: date,
    originalInstructions: text,
    ...evidenceSchema.shape,
  })
  .strict();
export const prescriptionExtractionSchema = z
  .object({
    metadata: prescriptionMetadataSchema,
    medications: z.array(medicationFieldsSchema).max(100),
    investigations: z.array(investigationSchema).max(100),
    unreadable: z.boolean(),
    warnings: z.array(z.string().max(300)).max(20),
  })
  .strict();
export const fixedScheduleSchema = z
  .object({
    times: z
      .array(z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/))
      .min(1)
      .max(12),
    daysOfWeek: z.array(z.number().int().min(0).max(6)).min(1).max(7),
    startDate: date,
    endDate: date,
    verified: z.literal(true),
  })
  .strict()
  .refine(
    (v) => !v.startDate || !v.endDate || v.startDate <= v.endDate,
    'End date must follow start date',
  );
export const medicationReviewSchema = z
  .object({
    revision: z.number().int().nonnegative(),
    reviewStatus: z.enum(['pending', 'accepted', 'rejected']),
    corrections: medicationFieldsSchema.partial().optional(),
    schedule: fixedScheduleSchema.nullable().optional(),
  })
  .strict();
export const prescriptionReviewSchema = z
  .object({
    revision: z.number().int().nonnegative(),
    corrections: prescriptionMetadataSchema.partial(),
  })
  .strict();
export const prescriptionConfirmSchema = z
  .object({
    itemIds: z.array(z.string().uuid()).max(100),
    investigationIndexes: z.array(z.number().int().min(0).max(99)).max(100),
    confirmFollowUp: z.boolean(),
    confirm: z.literal(true),
    acknowledgeWarnings: z.literal(true),
  })
  .strict();
export const medicationInputSchema = z
  .object({
    ...medicationFieldsSchema.shape,
    originalMedicationName: z.string().trim().min(1).max(200),
    status: z.enum(['active', 'ended', 'discontinued']).default('active'),
  })
  .strict();
export const adherenceSchema = z
  .object({
    medicationId: z.string().uuid(),
    status: z.enum(['taken', 'missed', 'skipped']),
    occurredAt: z.iso.datetime({ offset: true }),
    scheduledFor: z.iso.datetime({ offset: true }).nullable(),
    notes: z.string().max(2000),
    sideEffects: z.string().max(2000),
  })
  .strict();
export const workItemSchema = z
  .object({
    title: z.string().trim().min(1).max(300),
    date: date,
    interval: text,
    instructions: z.string().max(4000),
    status: z.enum(['pending', 'completed', 'cancelled']),
    completedDocumentId: z.string().uuid().nullable(),
  })
  .strict();
export const treatmentEventSchema = z
  .object({
    title: z.string().trim().min(1).max(300),
    date: z.iso.date(),
    notes: z.string().max(4000),
    type: z.enum(['consultation', 'treatment', 'medication_change']),
  })
  .strict();
export const medicalPagingSchema = z
  .object({
    page: z.coerce.number().int().min(1).max(10000).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(25),
  })
  .strict();
export type DocumentType = z.infer<typeof documentTypeSchema>;
export type Classification = z.infer<typeof classificationSchema>;
export type MedicationFields = z.infer<typeof medicationFieldsSchema>;
export type PrescriptionExtraction = z.infer<typeof prescriptionExtractionSchema>;
export type FixedSchedule = z.infer<typeof fixedScheduleSchema>;
export type MedicalWarning = { code: string; message: string; blocking: boolean };
export type MedicalRecord = {
  id: string;
  documentId: string | null;
  prescriptionId: string | null;
  createdAt: string;
  updatedAt: string;
  revision: number;
  data: Record<string, unknown>;
};
export type PrescriptionItem = {
  id: string;
  revision: number;
  reviewStatus: string;
  original: MedicationFields;
  effective: MedicationFields;
  schedule: FixedSchedule | null;
  warnings: MedicalWarning[];
  confirmed: boolean;
};
export type PrescriptionDetail = {
  id: string;
  documentId: string | null;
  state: string;
  revision: number;
  original: PrescriptionExtraction;
  confirmation: {
    itemIds: string[];
    investigationIndexes: number[];
    confirmFollowUp: boolean;
  } | null;
  metadata: PrescriptionExtraction['metadata'];
  items: PrescriptionItem[];
  createdAt: string;
  version: string;
  warnings: string[];
};
export type MedicalDocument = {
  processingProvider?: string;
  id: string;
  documentType: DocumentType;
  typeConfirmed: boolean;
  classification: Classification | null;
  revision: number;
  state: string;
  errorCode: string | null;
  prescriptionId: string | null;
  originalFilename: string;
  mimeType: string;
  pageCount: number;
  createdAt: string;
  reportStatus: string;
  dataClass: 'synthetic' | 'real';
};
export type TimelineEntry = {
  id: string;
  type: string;
  title: string;
  eventDate: string | null;
  uploadedAt: string;
  documentId: string | null;
  recordId: string;
  source: string;
};
export const medicalToolResultSchema = z
  .object({
    kind: z.literal('medical'),
    view: z.enum([
      'documents',
      'prescriptions',
      'comparison',
      'medications',
      'schedule',
      'adherence',
      'tests',
      'appointments',
      'timeline',
      'treatments',
    ]),
    title: z.string(),
    records: z
      .array(
        z
          .object({
            id: z.string(),
            title: z.string(),
            detail: z.string(),
            date: z.string().nullable(),
          })
          .strict(),
      )
      .max(100),
    page: z.number(),
    hasMore: z.boolean(),
    saved: z.boolean().optional(),
  })
  .strict();
