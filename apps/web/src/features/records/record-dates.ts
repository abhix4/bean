import { dateKey, type HealthRecord } from '../../../../../packages/shared/src';

const dayMs = 86_400_000;
const presetDays = { Day: 1, Week: 7, Month: 30, Quarter: 90 } as const;

export type DateRange = { from: string; to: string };
export type RecordPeriod = 'Week' | 'Month' | 'Quarter' | 'Custom';

export function recordDateRange(
  period: keyof typeof presetDays,
  zone: string,
  now = new Date(),
): DateRange {
  const to = dateKey(now.toISOString(), zone);
  const start = Date.parse(to + 'T12:00:00Z') - (presetDays[period] - 1) * dayMs;
  return { from: new Date(start).toISOString().slice(0, 10), to };
}

export function recordedDateRange(rows: HealthRecord[], zone: string): DateRange | null {
  let from = '';
  let to = '';
  for (const row of rows) {
    const day = dateKey(row.measuredAt, zone);
    if (!from || day < from) from = day;
    if (!to || day > to) to = day;
  }
  return from ? { from, to } : null;
}

export function dateRangeLength({ from, to }: DateRange) {
  return (Date.parse(to + 'T12:00:00Z') - Date.parse(from + 'T12:00:00Z')) / dayMs + 1;
}
