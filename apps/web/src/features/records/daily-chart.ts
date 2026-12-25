import { dateKey, type Kind } from '../../../../../packages/shared/src';
type Measurement = {
  id?: string;
  createdAt?: string;
  measuredAt: string;
  amountMl?: number;
  volumeMl?: number | null;
  systolic?: number;
  diastolic?: number;
  value?: number;
};
export type DailyPoint = {
  day: string;
  value: number | null;
  systolic: number | null;
  diastolic: number | null;
  entries: number;
  knownEntries: number;
};
// Callers select a single lab marker, original unit and specimen before grouping.
export function dailyChart(
  records: Measurement[],
  kind: Kind,
  zone: string,
): DailyPoint[] {
  const days = new Map<string, DailyPoint>();
  const sorted = records
    .slice()
    .sort(
      (a, b) =>
        Date.parse(a.measuredAt) - Date.parse(b.measuredAt) ||
        (a.createdAt ?? '').localeCompare(b.createdAt ?? '') ||
        (a.id ?? '').localeCompare(b.id ?? ''),
    );
  for (const record of sorted) {
    const day = dateKey(record.measuredAt, zone);
    const point = days.get(day) ?? {
      day,
      value: null,
      systolic: null,
      diastolic: null,
      entries: 0,
      knownEntries: 0,
    };
    point.entries++;
    const value =
      kind === 'fluids'
        ? record.amountMl
        : kind === 'urine'
          ? 1
          : kind === 'blood-pressure'
            ? record.systolic
            : record.value;
    if (typeof value === 'number' && Number.isFinite(value)) {
      point.knownEntries++;
      point.value =
        kind === 'fluids' || kind === 'urine' ? (point.value ?? 0) + value : value;
      if (kind === 'blood-pressure') {
        point.systolic = record.systolic ?? null;
        point.diastolic = record.diastolic ?? null;
      }
    }
    days.set(day, point);
  }
  return [...days.values()].sort((a, b) => a.day.localeCompare(b.day));
}
export function fillDailyChart(
  points: DailyPoint[],
  fromDay: string,
  toDay: string,
): DailyPoint[] {
  const byDay = new Map(points.map((point) => [point.day, point]));
  const start = Date.parse(fromDay + 'T12:00:00Z');
  const end = Date.parse(toDay + 'T12:00:00Z');
  if (!Number.isFinite(start) || !Number.isFinite(end) || start > end) return points;
  const filled: DailyPoint[] = [];
  for (let time = start; time <= end; time += 86400000) {
    const day = new Date(time).toISOString().slice(0, 10);
    filled.push(
      byDay.get(day) ?? {
        day,
        value: null,
        systolic: null,
        diastolic: null,
        entries: 0,
        knownEntries: 0,
      },
    );
  }
  return filled;
}
export function chartDayLabel(day: string) {
  return new Date(day + 'T12:00:00Z').toLocaleDateString([], {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}
