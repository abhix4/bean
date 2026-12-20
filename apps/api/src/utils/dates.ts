import { dateKey } from '../../../../packages/shared/src';
export function shiftDate(date: string, days: number) {
  const d = new Date(date + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
// First UTC instant whose local calendar date is >= the requested date.
// Searching the date boundary handles 23/25 hour days and skipped local dates.
export function localMidnight(date: string, zone: string) {
  const anchor = Date.parse(date + 'T00:00:00Z');
  let lo = anchor - 48 * 3600000,
    hi = anchor + 48 * 3600000;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (dateKey(new Date(mid).toISOString(), zone) < date) lo = mid + 1;
    else hi = mid;
  }
  return new Date(lo).toISOString();
}
export function calendarRange(date: string, zone: string, weekly = false) {
  const start = weekly ? shiftDate(date, -6) : date;
  return {
    from: localMidnight(start, zone),
    to: localMidnight(shiftDate(date, 1), zone),
    days: Array.from({ length: weekly ? 7 : 1 }, (_, i) => shiftDate(start, i)),
  };
}
