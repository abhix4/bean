import { describe, expect, it } from 'vitest';
import { dailyChart } from '../apps/web/src/features/records/daily-chart';
describe('one chart point per local day', () => {
  it('totals fluid entries by profile timezone and sorts calendar days', () => {
    const records = [
      { measuredAt: '2026-12-20T21:00:00Z', amountMl: 300 },
      { measuredAt: '2026-12-20T18:00:00Z', amountMl: 50 },
      { measuredAt: '2026-12-20T20:00:00Z', amountMl: 200 },
    ];
    const original = structuredClone(records);
    expect(
      dailyChart(records, 'fluids', 'Asia/Kolkata').map(({ day, value, entries }) => ({
        day,
        value,
        entries,
      })),
    ).toEqual([
      { day: '2026-12-20', value: 50, entries: 1 },
      { day: '2026-12-21', value: 500, entries: 2 },
    ]);
    expect(records).toEqual(original);
  });
  it('keeps the latest biomarker value rather than adding or averaging it', () => {
    expect(
      dailyChart(
        [
          { measuredAt: '2026-12-21T20:00:00Z', value: 1.4 },
          { measuredAt: '2026-12-21T08:00:00Z', value: 1.1 },
        ],
        'labs',
        'UTC',
      ),
    ).toMatchObject([{ day: '2026-12-21', value: 1.4, entries: 2 }]);
  });
  it('keeps the blood pressure pair from the latest reading together', () => {
    expect(
      dailyChart(
        [
          { measuredAt: '2026-12-21T08:00:00Z', systolic: 120, diastolic: 80 },
          { measuredAt: '2026-12-21T18:00:00Z', systolic: 118, diastolic: 76 },
        ],
        'blood-pressure',
        'UTC',
      ),
    ).toMatchObject([{ value: 118, systolic: 118, diastolic: 76, entries: 2 }]);
  });
  it('counts every recorded urine event regardless of volume', () => {
    expect(
      dailyChart(
        [
          { measuredAt: '2026-12-20T10:00:00Z', volumeMl: null },
          { measuredAt: '2026-12-21T08:00:00Z', volumeMl: 0 },
          { measuredAt: '2026-12-21T10:00:00Z', volumeMl: 200 },
          { measuredAt: '2026-12-21T12:00:00Z', volumeMl: null },
        ],
        'urine',
        'UTC',
      ),
    ).toMatchObject([
      { value: 1, entries: 1, knownEntries: 1 },
      { value: 3, entries: 3, knownEntries: 3 },
    ]);
  });
  it('keeps different years distinct even when axis labels share month and day', () => {
    expect(
      dailyChart(
        [
          { measuredAt: '2026-01-01T12:00:00Z', value: 1 },
          { measuredAt: '2025-01-01T12:00:00Z', value: 2 },
        ],
        'labs',
        'UTC',
      ).map((point) => point.day),
    ).toEqual(['2025-01-01', '2026-01-01']);
  });
  it('groups both sides of a DST clock change into the same local day', () => {
    expect(
      dailyChart(
        [
          { measuredAt: '2026-11-01T01:30:00-04:00', amountMl: 200 },
          { measuredAt: '2026-11-01T01:30:00-05:00', amountMl: 300 },
        ],
        'fluids',
        'America/New_York',
      ),
    ).toMatchObject([{ day: '2026-11-01', value: 500 }]);
  });
});
