import type { HealthRecord } from '../../../../packages/shared/src';
import { publicRecord } from '../services/health';

export function biomarkerTrend(
  marker: string,
  unit: string,
  rows: Omit<HealthRecord, 'userId'>[],
  hasMore: boolean,
) {
  const records = rows.map(publicRecord);
  const missingInformation: string[] = [];
  const comparable =
    rows.length >= 2 &&
    rows.every(
      (r) =>
        r.marker === marker &&
        r.unit === unit &&
        r.specimenType === rows[0].specimenType &&
        Number.isFinite(r.value) &&
        Number.isFinite(Date.parse(r.measuredAt)),
    );
  if (!comparable)
    missingInformation.push(
      'At least two dated values with matching marker, original unit and specimen are required.',
    );
  if (hasMore)
    missingInformation.push(
      'Only the selected page is included; this is not the complete history.',
    );
  const sorted = [...rows].sort(
    (a, b) => Date.parse(a.measuredAt) - Date.parse(b.measuredAt),
  );
  const first = sorted[0],
    last = sorted.at(-1);
  const elapsedDays = comparable
    ? (Date.parse(last!.measuredAt) - Date.parse(first.measuredAt)) / 86400000
    : null;
  const valid = comparable && elapsedDays! > 0;
  if (comparable && !valid)
    missingInformation.push('Distinct measurement timestamps are required.');
  const difference = valid ? last!.value! - first.value! : null;
  return {
    kind: 'biomarker-trend' as const,
    marker,
    unit,
    records,
    hasMore,
    difference,
    percentChange: valid && first.value !== 0 ? (difference! / first.value!) * 100 : null,
    elapsedDays: valid ? elapsedDays : null,
    missingInformation,
  };
}
