import { z } from 'zod';
export const kinds = ['fluids', 'urine', 'blood-pressure', 'labs', 'logs'] as const;
export type Kind = (typeof kinds)[number];
export const markers = [
  'Creatinine',
  'eGFR',
  'BUN',
  'Urea',
  'Potassium',
  'Sodium',
  'Urine albumin',
  'Urine albumin-to-creatinine ratio',
  'Hemoglobin',
] as const;
export const labUnits: Record<(typeof markers)[number], readonly string[]> = {
  Creatinine: ['mg/dL', 'µmol/L', 'umol/L'],
  eGFR: ['mL/min/1.73m²', 'mL/min/1.73m2', 'mL/min/1.73 m²'],
  BUN: ['mg/dL', 'mmol/L'],
  Urea: ['mg/dL', 'mmol/L'],
  Potassium: ['mmol/L', 'mEq/L'],
  Sodium: ['mmol/L', 'mEq/L'],
  'Urine albumin': ['mg/L', 'mg/dL', 'µg/mL', 'ug/mL', 'mg/24h'],
  'Urine albumin-to-creatinine ratio': ['mg/g', 'mg/mmol'],
  Hemoglobin: ['g/dL', 'g/L', 'mmol/L'],
};
export function knownMarker(value: string) {
  return markers.find((m) => m.toLowerCase() === value.trim().toLowerCase());
}
export const biomarkerSchema = z
  .string()
  .trim()
  .min(1)
  .max(120)
  .regex(/^[^\u0000-\u001f\u007f]+$/)
  .transform((v) => knownMarker(v) ?? v);
export const labUnitSchema = z
  .string()
  .trim()
  .min(0)
  .max(40)
  .regex(/^[^\u0000-\u001f\u007f]*$/);
export function validLabUnit(marker: string, unit: string) {
  const known = knownMarker(marker);
  return (
    labUnitSchema.safeParse(unit).success &&
    (unit === '' || !known || labUnits[known].includes(unit))
  );
}
const time = z.iso.datetime({ offset: true });
const base = { measuredAt: time };
export const moods = ['Excited', 'Happy', 'Angry', 'Stressed', 'Sad'] as const;
export type Mood = (typeof moods)[number];
export const checkInNoteLimit = 200;
export const factorLimit = 12;
export const factorLength = 32;
const checkInSchema = z
  .object({
    mood: z.enum(moods),
    factors: z.array(z.string().trim().min(1).max(factorLength)).max(factorLimit),
  })
  .strict();
export type CheckIn = z.infer<typeof checkInSchema>;
export const schemas = {
  fluids: z
    .object({
      ...base,
      amountMl: z.number().positive().finite(),
      fluidType: z
        .string()
        .min(1)
        .max(80)
        .refine((name) => name.trim().length > 0, 'Choose a fluid type'),
    })
    .strict(),
  urine: z
    .object({
      ...base,
      volumeMl: z.number().nonnegative().finite().nullable().optional().default(null),
      notes: z.string().max(1000).default(''),
    })
    .strict(),
  'blood-pressure': z
    .object({
      ...base,
      systolic: z.number().int().positive(),
      diastolic: z.number().int().positive(),
    })
    .strict(),
  labs: z
    .object({
      ...base,
      marker: biomarkerSchema,
      value: z.number().nonnegative().finite(),
      unit: labUnitSchema.default(''),
      specimenType: z
        .string()
        .trim()
        .min(1)
        .max(100)
        .regex(/^[^\u0000-\u001f\u007f]+$/)
        .nullable()
        .optional(),
      notes: z.string().max(1000).default(''),
    })
    .strict()
    .refine((v) => validLabUnit(v.marker, v.unit), {
      message: 'Unsupported unit for this biomarker',
      path: ['unit'],
    }),
  logs: z
    .object({
      ...base,
      description: z.string().trim().min(1).max(200),
      checkIn: checkInSchema.nullish(),
      intensity: z.number().int().min(1).max(10).nullable().default(null),
      location: z.string().trim().max(160).nullable().default(null),
      duration: z.string().trim().max(120).nullable().default(null),
      notes: z.string().max(1000).default(''),
    })
    .strict()
    .refine((log) => !log.checkIn || log.intensity != null, {
      message: 'Choose the intensity of your mood',
      path: ['intensity'],
    })
    .refine((log) => !log.checkIn || log.notes.length <= checkInNoteLimit, {
      message: 'Mood log notes can have up to 200 characters',
      path: ['notes'],
    }),
};
export const profileGenders = [
  'woman',
  'man',
  'non-binary',
  'another',
  'prefer-not-to-say',
] as const;
export const ckdStages = ['1', '2', '3', '3a', '3b', '4', '5', 'unsure', 'none'] as const;

export const profileSchema = z
  .object({
    name: z.string().trim().min(1).max(80),
    timezone: z.string().refine((v) => {
      try {
        new Intl.DateTimeFormat('en', { timeZone: v });
        return true;
      } catch {
        return false;
      }
    }, 'Invalid time zone'),
    dateOfBirth: z.iso.date().nullable(),
    medicalHistory: z.string().max(4000),
    preferredLanguage: z.string().min(1).max(60),
    prescribedFluidTargetMl: z.number().positive().finite().nullable(),
    age: z.number().int().min(0).max(130).nullable(),
    gender: z.enum(profileGenders).nullable(),
    ckdStage: z.enum(ckdStages).nullable(),
    country: z.string().trim().min(1).max(80).nullable(),
    dailyLabMarkers: z
      .array(biomarkerSchema)
      .max(400)
      .transform((markers) => {
        const seen = new Set<string>();
        return markers.filter((marker) => {
          const key = marker.toLowerCase();
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        });
      })
      .nullable(),
  })
  .strict();
export type Profile = z.infer<typeof profileSchema> & {
  onboardingCompletedAt: string | null;
};
export const onboardingSchema = profileSchema
  .pick({
    name: true,
    timezone: true,
    age: true,
    gender: true,
    ckdStage: true,
    country: true,
    dailyLabMarkers: true,
  })
  .extend({ dailyLabMarkers: profileSchema.shape.dailyLabMarkers.unwrap() });
export type OnboardingDetails = z.infer<typeof onboardingSchema>;
export type HealthRecord = {
  id: string;
  userId: string;
  measuredAt: string;
  createdAt: string;
  amountMl?: number;
  fluidType?: string;
  volumeMl?: number | null;
  systolic?: number;
  diastolic?: number;
  marker?: string;
  value?: number;
  unit?: string;
  description?: string;
  checkIn?: CheckIn | null;
  intensity?: number | null;
  location?: string | null;
  duration?: string | null;
  notes?: string;
  sourceType?: string;
  reportId?: string | null;
  reportExtractionId?: string | null;
  reportPage?: number | null;
  specimenType?: string | null;
};
// A date range or chart formats many instants for one account. Keep only
// the last zone so a long-lived Worker cannot retain an unbounded cache.
let calendar: { zone: string; formatter: Intl.DateTimeFormat } | undefined;
export function dateKey(date: string, zone: string) {
  if (!calendar || calendar.zone !== zone) {
    calendar = {
      zone,
      formatter: new Intl.DateTimeFormat('en-CA', {
        timeZone: zone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }),
    };
  }
  return calendar.formatter.format(new Date(date));
}
export function total(rows: HealthRecord[], field: 'amountMl' | 'volumeMl') {
  let sum: number | null = null;
  for (const row of rows) {
    const value = row[field];
    if (typeof value === 'number') sum = (sum ?? 0) + value;
  }
  return sum;
}

export const resourceId = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[A-Za-z0-9_-]+$/);
export const historyQuery = z
  .object({
    from: z.iso.datetime({ offset: true }).optional(),
    to: z.iso.datetime({ offset: true }).optional(),
    page: z.coerce.number().int().positive().max(1000000).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(50),
    marker: biomarkerSchema.optional(),
    unit: labUnitSchema.optional(),
    order: z.enum(['asc', 'desc']).default('desc'),
  })
  .strict()
  .refine(
    (v) => !v.from || !v.to || Date.parse(v.from) < Date.parse(v.to),
    'from must be before to',
  )
  .refine(
    (v) =>
      !v.unit ||
      (v.marker
        ? validLabUnit(v.marker, v.unit)
        : labUnitSchema.safeParse(v.unit).success),
    'Unsupported lab unit',
  );
export type HistoryQuery = z.infer<typeof historyQuery>;
export type HistoryFilter = Partial<HistoryQuery>;
export type Page<T> = {
  data: T[];
  meta: { page: number; limit: number; total: number; hasMore: boolean };
};
export type ApiErrorBody = {
  error: { code: string; message: string; details?: unknown };
};

export { biomarkerSuggestionGroups, biomarkerSuggestions } from './biomarker-suggestions';
