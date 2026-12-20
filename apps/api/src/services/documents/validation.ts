import type {
  MedicationFields,
  MedicalWarning,
  FixedSchedule,
  Classification,
} from '../../../../../packages/shared/src/medical';
import { AppError } from '../../utils/errors';
export function validateMedication(
  item: MedicationFields,
  pageCount: number,
  original?: MedicationFields,
): MedicalWarning[] {
  const warnings: MedicalWarning[] = [];
  const add = (code: string, message: string, blocking = false) =>
    warnings.push({ code, message, blocking });
  if (!item.originalMedicationName?.trim())
    add('MISSING_NAME', 'Confirm the medication name against the original.', true);
  if (
    /\b(stop|discontinue|discontinued|ceased|cease)\b/i.test(
      item.originalInstructions ?? '',
    ) &&
    !item.documentedAction
  )
    add(
      'UNRESOLVED_ACTION',
      'A stopping instruction is present. Explicitly review its documented action before importing.',
      true,
    );
  if (item.documentedAction === 'stop')
    add(
      'DOCUMENTED_STOP',
      'This creates a historical discontinued record. Reconcile any earlier active medication explicitly.',
    );
  if (!item.strength?.trim())
    add('MISSING_STRENGTH', 'Strength was not provided; do not infer it.');
  if (!item.originalInstructions?.trim())
    add(
      'MISSING_INSTRUCTIONS',
      'Instructions are missing. No schedule can be activated.',
    );
  if (!item.dosageAmount || !item.dosageUnit || !item.frequency)
    add(
      'INCOMPLETE_SCHEDULE',
      'Confirm dosage, dosage unit and frequency before creating a fixed schedule.',
    );
  if (
    /\b(OD|BD|BID|TDS|TID|SOS|PRN|QID)\b|\d\s*[-–]\s*\d\s*[-–]\s*\d/i.test(
      item.frequency ?? '',
    )
  )
    add(
      'AMBIGUOUS_FREQUENCY',
      'Abbreviated frequency must be explicitly resolved by the user.',
    );
  if (item.asNeededInstructions || item.taperingInstructions)
    add(
      'TEXT_ONLY_SCHEDULE',
      'As-needed and tapering instructions are retained as text.',
    );
  if (!item.sourcePage || item.sourcePage > pageCount || !item.sourceExcerpt?.trim())
    add(
      'MISSING_EVIDENCE',
      'Source page/excerpt is missing or invalid. Compare with the original.',
    );
  if (item.startDate && item.endDate && item.startDate > item.endDate)
    add('INVALID_DATE_RANGE', 'End date must follow start date.', true);
  if (original?.sourcePage && item.sourcePage !== original.sourcePage)
    add('CORRECTED_SOURCE', 'Source reference was corrected.');
  return warnings;
}
export function validateSchedule(
  item: MedicationFields,
  schedule: FixedSchedule | null,
  original: MedicationFields,
) {
  if (!schedule) return;
  if (item.documentedAction === 'stop')
    throw new AppError(
      422,
      'DOCUMENTED_STOP',
      'Stopping instructions cannot create active medication schedules.',
    );
  if (
    item.asNeededInstructions ||
    item.taperingInstructions ||
    original.asNeededInstructions ||
    original.taperingInstructions
  )
    throw new AppError(
      422,
      'TEXT_ONLY_SCHEDULE',
      'Complex tapering and as-needed instructions must remain text in this version.',
    );
  if (
    !item.dosageAmount?.trim() ||
    !item.dosageUnit?.trim() ||
    !item.frequency?.trim() ||
    !item.originalInstructions?.trim()
  )
    throw new AppError(
      422,
      'UNRESOLVED_SCHEDULE',
      'Confirm dose, dosage unit, frequency and original instructions before activating a schedule.',
    );
  if (
    /\b(OD|BD|BID|TDS|TID|SOS|PRN|QID)\b|\d\s*[-–]\s*\d\s*[-–]\s*\d/i.test(item.frequency)
  )
    throw new AppError(
      422,
      'UNRESOLVED_SCHEDULE',
      'Resolve abbreviated frequency explicitly before activating a fixed schedule.',
    );
  if (
    new Set(schedule.times).size !== schedule.times.length ||
    new Set(schedule.daysOfWeek).size !== schedule.daysOfWeek.length
  )
    throw new AppError(
      422,
      'DUPLICATE_SCHEDULE',
      'Schedule times and days must be distinct.',
    );
}
export function validateClassification(value: Classification, pages: number) {
  if (value.pages.some((range) => range.from > range.to || range.to > pages))
    throw new AppError(
      422,
      'INVALID_CLASSIFICATION',
      'Classification page ranges do not match the document.',
    );
  return value;
}
