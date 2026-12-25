import { z } from 'zod';
export const reportStatuses = [
  'uploaded',
  'processing',
  'review_required',
  'completed',
  'failed',
] as const;
export const reviewStatuses = ['pending', 'accepted', 'corrected', 'rejected'] as const;
export const reportTestSchema = z
  .object({
    id: z.string().min(1).max(120),
    parentTestId: z.string().min(1).max(120).nullable().optional(),
    name: z.string().max(200),
    specimenType: z.string().max(100).nullable(),
    measurementDate: z.string().max(80).nullable(),
    sourcePage: z.number().int().min(1).max(200).nullable(),
    sourceExcerpt: z.string().max(1200).nullable(),
  })
  .strict();
export const measurementAdvisorySchema = z
  .object({
    unit: z.string().max(80).nullable(),
    specimenType: z
      .enum(['serum', 'plasma', 'blood', 'whole blood', 'urine'])
      .nullable(),
  })
  .strict();
export const extractedMeasurementSchema = z
  .object({
    biomarker: z.string().max(120).nullable(),
    testId: z.string().max(120).nullable().optional(),
    testContext: reportTestSchema.optional(),
    rowSpecimenType: z.string().max(100).nullable().optional(),
    originalMarkerName: z.string().max(200).nullable(),
    rawValue: z.string().max(120).nullable(),
    numericValue: z.number().finite().nullable(),
    originalUnit: z.string().max(80).nullable(),
    referenceRange: z.string().max(200).nullable(),
    measurementDate: z.string().max(80).nullable(),
    specimenType: z.string().max(100).nullable(),
    sourcePage: z.number().int().min(1).max(200).nullable(),
    sourceExcerpt: z.string().max(1200).nullable(),
    advisorySuggestions: measurementAdvisorySchema.optional(),
  })
  .strict();
export const reportExtractionSchema = z
  .object({
    laboratoryName: z.string().max(200).nullable(),
    reportDate: z.string().max(80).nullable(),
    specimenCollectionDate: z.string().max(80).nullable(),
    unreadable: z.boolean(),
    documentWarnings: z.array(z.string().max(300)).max(20),
    tests: z.array(reportTestSchema).max(100).optional(),
    items: z.array(extractedMeasurementSchema).max(200),
  })
  .strict();
export type ExtractedMeasurement = z.infer<typeof extractedMeasurementSchema>;
export type ExtractedReport = z.infer<typeof reportExtractionSchema>;
export const correctionSchema = extractedMeasurementSchema
  .pick({
    biomarker: true,
    rawValue: true,
    numericValue: true,
    originalUnit: true,
    measurementDate: true,
    specimenType: true,
  })
  .partial()
  .strict();
export const reviewPatchSchema = z
  .object({
    revision: z.number().int().nonnegative(),
    reviewStatus: z.enum(reviewStatuses),
    corrections: correctionSchema.optional(),
  })
  .strict();
export const confirmReportSchema = z
  .object({
    extractionIds: z.array(z.string().uuid()).max(200),
    confirm: z.literal(true),
    acknowledgeWarnings: z.boolean().default(false),
  })
  .strict();
export type ValidationWarning = { code: string; message: string; blocking: boolean };
export type ReportDto = {
  processingProvider?: string;
  id: string;
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
  pageCount: number;
  status: (typeof reportStatuses)[number];
  storageState: string;
  deletionMode: string | null;
  reportDate: string | null;
  laboratoryName: string | null;
  extractionModel: string | null;
  extractionVersion: string | null;
  runVersion: number;
  errorCode: string | null;
  createdAt: string;
  updatedAt: string;
  processedAt: string | null;
  reviewedAt: string | null;
  documentWarnings: string[];
  dataClass: 'synthetic' | 'real';
};
export type ExtractionDto = {
  id: string;
  reportId: string;
  runVersion: number;
  original: ExtractedMeasurement;
  effective: ExtractedMeasurement;
  reviewStatus: (typeof reviewStatuses)[number];
  revision: number;
  warnings: ValidationWarning[];
  confirmedLabResultId: string | null;
  corrected: boolean;
};
