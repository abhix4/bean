import { z } from 'zod';
import {
  knownMarker,
  biomarkerSchema,
  validLabUnit,
} from '../../../../../packages/shared/src';
import {
  extractedMeasurementSchema,
  type ExtractedMeasurement,
  type ValidationWarning,
  type ExtractedReport,
} from '../../../../../packages/shared/src/reports';
export function effectiveMeasurement(
  originalJson: string,
  correctionsJson: string,
): ExtractedMeasurement {
  return extractedMeasurementSchema.parse({
    ...JSON.parse(originalJson),
    ...JSON.parse(correctionsJson),
  });
}
export function sanitizeAdvisorySuggestions(
  item: ExtractedMeasurement,
): ExtractedMeasurement {
  const suggestions = item.advisorySuggestions;
  if (!suggestions) return item;
  const marker = item.biomarker ? knownMarker(item.biomarker) : undefined;
  if (!marker) return { ...item, advisorySuggestions: undefined };
  const unit =
    !item.originalUnit &&
    suggestions.unit?.trim() &&
    validLabUnit(marker, suggestions.unit)
      ? suggestions.unit
      : null;
  const isUrineMarker = [
    'Urine albumin',
    'Urine albumin-to-creatinine ratio',
  ].includes(marker);
  const specimen =
    !item.specimenType &&
    suggestions.specimenType &&
    (isUrineMarker
      ? suggestions.specimenType === 'urine'
      : suggestions.specimenType !== 'urine')
      ? suggestions.specimenType
      : null;
  return unit || specimen
    ? { ...item, advisorySuggestions: { unit, specimenType: specimen } }
    : { ...item, advisorySuggestions: undefined };
}
export function validateExtraction(
  item: ExtractedMeasurement,
  original: ExtractedMeasurement,
  pageCount: number,
  all: ExtractedMeasurement[] = [],
): ValidationWarning[] {
  const warnings: ValidationWarning[] = [];
  const add = (code: string, message: string, blocking = true) =>
    warnings.push({ code, message, blocking });
  const marker = item.biomarker ? knownMarker(item.biomarker) : undefined;
  if (!biomarkerSchema.safeParse(item.biomarker).success)
    add('INVALID_BIOMARKER', 'Enter a biomarker name of at most 120 characters.');
  else if (!marker)
    add(
      'CUSTOM_BIOMARKER',
      'Custom biomarker: verify the exact label, specimen and original unit before confirming.',
      false,
    );
  if (!item.originalUnit)
    add(
      'NO_UNIT_REPORTED',
      'No unit is printed for this result. It will be saved without a unit; verify the original.',
      false,
    );
  else if (!validLabUnit(item.biomarker || '', item.originalUnit))
    add(
      'UNSUPPORTED_UNIT',
      'This unit is not supported for the selected biomarker. No conversion has been applied.',
    );
  const qualified = (value: string | null) =>
    !!value &&
    /[<>≤≥~]|\b(?:less|greater|below|above|negative|positive|trace)\b|\d\s*[-–]\s*\d/i.test(
      value,
    );
  if (qualified(original.rawValue) || qualified(item.rawValue))
    add(
      'QUALIFIED_RESULT',
      'Qualified results cannot be imported as exact laboratory measurements. Keep this result in the report or reject it.',
    );
  const numeric =
    item.rawValue !== null && /^[+]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(item.rawValue.trim())
      ? Number(item.rawValue)
      : null;
  if (
    numeric === null ||
    !Number.isFinite(numeric) ||
    item.numericValue === null ||
    item.numericValue < 0
  )
    add('INVALID_NUMERIC_VALUE', 'An exact, readable numeric value is required.');
  else if (numeric !== item.numericValue)
    add('CONFLICTING_VALUE', 'The numeric value does not match the raw printed value.');
  if (!item.measurementDate)
    add(
      'MISSING_MEASUREMENT_DATE',
      'Confirm the specimen/result date. The report generation date is not automatically substituted.',
    );
  else if (
    !z.iso.date().safeParse(item.measurementDate).success &&
    !z.iso.datetime({ offset: true }).safeParse(item.measurementDate).success
  )
    add('INVALID_DATE', 'Confirm a valid measurement date or timestamp.');
  const specimen = item.specimenType?.toLowerCase().trim();
  if (
    !specimen ||
    !['serum', 'plasma', 'blood', 'whole blood', 'urine'].includes(specimen)
  )
    add(
      'AMBIGUOUS_SPECIMEN',
      'Confirm whether this measurement came from serum, plasma, blood or urine.',
    );
  else if (
    marker &&
    (['Urine albumin', 'Urine albumin-to-creatinine ratio'].includes(marker)
      ? specimen !== 'urine'
      : specimen === 'urine')
  )
    add(
      'SPECIMEN_MISMATCH',
      'This specimen is incompatible with the selected supported biomarker. Do not combine urine and blood measurements.',
    );
  if (!item.sourcePage || item.sourcePage > pageCount)
    add(
      'MISSING_SOURCE_PAGE',
      'A valid source page is missing; compare the original document carefully.',
      false,
    );
  if (!item.sourceExcerpt?.trim())
    add(
      'MISSING_SOURCE_EVIDENCE',
      'No supporting excerpt was extracted. Inspect the original document.',
      false,
    );
  if (item.rawValue && item.sourceExcerpt && !item.sourceExcerpt.includes(item.rawValue))
    add(
      'EVIDENCE_MISMATCH',
      'The quoted excerpt does not contain the raw value. Verify it against the original.',
      false,
    );
  const peers = all.filter(
    (v) =>
      v !== item &&
      v.biomarker === item.biomarker &&
      v.originalUnit === item.originalUnit &&
      v.measurementDate === item.measurementDate &&
      v.specimenType === item.specimenType,
  );
  if (peers.some((v) => v.rawValue === item.rawValue))
    add(
      'DUPLICATE_MEASUREMENT',
      'Another extracted row appears to repeat this measurement. Confirm only distinct measurements.',
      false,
    );
  if (peers.some((v) => v.rawValue !== item.rawValue))
    add(
      'CONFLICTING_MEASUREMENTS',
      'Different values share the same biomarker/date/specimen. Verify whether they are separate measurements.',
      false,
    );
  return warnings;
}
export function metadataWarnings(result: ExtractedReport) {
  const warnings = [...result.documentWarnings];
  if (result.unreadable) warnings.push('The model marked this document unreadable.');
  if (!result.items.length)
    warnings.push(
      'No measurement rows were extracted. Inspect the document or retry with a clearer report.',
    );
  if (result.reportDate && !z.iso.date().safeParse(result.reportDate).success)
    warnings.push('The report generation date needs verification.');
  return warnings;
}
