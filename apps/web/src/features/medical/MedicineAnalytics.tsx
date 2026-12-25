import { useEffect, useMemo, useState } from 'react';
import { dateKey } from '../../../../../packages/shared/src';
import type { MedicalRecord } from '../../../../../packages/shared/src/medical';
import { request, type List } from './client';
import './medicine-analytics.css';

type Range = '7' | '30' | '90' | 'custom';
const dayMs = 86400000;
function shiftDay(day: string, offset: number) {
  return new Date(Date.parse(day + 'T12:00:00Z') + offset * dayMs)
    .toISOString()
    .slice(0, 10);
}
const shortDate = (day: string) =>
  new Date(day + 'T12:00:00Z').toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
async function allPages(path: string, signal: AbortSignal) {
  const rows: MedicalRecord[] = [];
  for (let page = 1; ; page++) {
    const result = await request<List<MedicalRecord>>(
      `${path}${path.includes('?') ? '&' : '?'}limit=100&page=${page}`,
      { signal },
    );
    rows.push(...result.data);
    if (!result.meta.hasMore) return rows;
  }
}
function stats(rows: MedicalRecord[]) {
  const taken = rows.filter((row) => row.data.status === 'taken').length;
  return {
    taken,
    total: rows.length,
    percent: rows.length ? Math.round((taken / rows.length) * 100) : null,
  };
}
export function MedicineAnalytics({
  version,
  onAskBean,
  timezone,
  onRangeChange,
}: {
  version: number;
  onAskBean: () => void;
  timezone: string;
  onRangeChange: (caption: string) => void;
}) {
  const zone = timezone;
  const today = dateKey(new Date().toISOString(), zone);
  const [range, setRange] = useState<Range>('30');
  useEffect(() => {
    onRangeChange(
      range === 'custom'
        ? 'Custom adherence & patterns'
        : `${range}-day adherence & patterns`,
    );
  }, [range, onRangeChange]);
  const [customFrom, setCustomFrom] = useState(shiftDay(today, -29));
  const [customTo, setCustomTo] = useState(today);
  const [medicine, setMedicine] = useState('all');
  const [selectedDay, setSelectedDay] = useState(today);
  const [logs, setLogs] = useState<MedicalRecord[]>([]);
  const [medications, setMedications] = useState<MedicalRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const from = range === 'custom' ? customFrom : shiftDay(today, 1 - Number(range));
  const to = range === 'custom' ? customTo : today;
  const count =
    Math.round(
      (Date.parse(to + 'T12:00:00Z') - Date.parse(from + 'T12:00:00Z')) / dayMs,
    ) + 1;
  const valid = !!from && !!to && Number.isFinite(count) && count > 0 && count <= 366;
  useEffect(() => {
    if (!valid) return;
    const controller = new AbortController();
    setLoading(true);
    setError('');
    // Fetch one UTC day around each boundary, then apply the local calendar-day filter.
    const lower = shiftDay(from, -1) + 'T00:00:00.000Z';
    const upper = shiftDay(to, 1) + 'T23:59:59.999Z';
    Promise.all([
      allPages(
        'medication-logs?from=' +
          encodeURIComponent(lower) +
          '&to=' +
          encodeURIComponent(upper),
        controller.signal,
      ),
      allPages('medications', controller.signal),
    ])
      .then(([events, meds]) => {
        if (controller.signal.aborted) return;
        setLogs(
          events.filter((row) => {
            const day = dateKey(String(row.data.occurredAt), zone);
            return day >= from && day <= to;
          }),
        );
        setMedications(meds);
        setLoading(false);
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        setError(
          cause instanceof Error ? cause.message : 'Unable to load medicine analytics.',
        );
        setLoading(false);
      });
    return () => controller.abort();
  }, [from, to, valid, version, retry, zone]);
  const filtered = useMemo(
    () => logs.filter((row) => medicine === 'all' || row.data.medicationId === medicine),
    [logs, medicine],
  );
  const summary = stats(filtered);
  const days = valid
    ? Array.from({ length: count }, (_, index) => shiftDay(from, index))
    : [];
  const selection = selectedDay >= from && selectedDay <= to ? selectedDay : to;
  const daily = useMemo(() => {
    const map = new Map<string, MedicalRecord[]>();
    for (const row of filtered) {
      const day = dateKey(String(row.data.occurredAt), zone);
      map.set(day, [...(map.get(day) ?? []), row]);
    }
    return map;
  }, [filtered, zone]);
  const selectedLogs = daily.get(selection) ?? [];
  const selectedStats = stats(selectedLogs);
  const details = `${shortDate(selection)} · ${selectedLogs.length ? `${selectedStats.taken} taken, ${selectedLogs.filter((row) => row.data.status === 'missed').length} missed, ${selectedLogs.filter((row) => row.data.status === 'skipped').length} skipped` : 'No doses recorded'}`;
  const medicineRows = medications.filter((row) =>
    logs.some((log) => log.data.medicationId === row.id),
  );
  const name = (row: MedicalRecord) =>
    [row.data.originalMedicationName, row.data.strength, row.data.strengthUnit]
      .filter(Boolean)
      .join(' ');
  const activeName = medications.find((row) => row.id === medicine);
  return (
    <div className="medicine-analytics" aria-label="Medicine analytics">
      <section className="ma-summary" aria-labelledby="ma-heading">
        <div className="ma-range-tabs" role="group" aria-label="Analytics timeframe">
          {(['7', '30', '90', 'custom'] as const).map((value) => (
            <button
              key={value}
              aria-pressed={range === value}
              onClick={() => setRange(value)}
            >
              {value === 'custom' ? 'Custom' : value + ' days'}
            </button>
          ))}
        </div>
        {range === 'custom' && (
          <div className="ma-custom-range">
            <label>
              From
              <input
                aria-label="Analytics from date"
                type="date"
                value={customFrom}
                max={customTo || undefined}
                onChange={(event) => setCustomFrom(event.target.value)}
              />
            </label>
            <label>
              To
              <input
                aria-label="Analytics to date"
                type="date"
                value={customTo}
                min={customFrom || undefined}
                onChange={(event) => setCustomTo(event.target.value)}
              />
            </label>
          </div>
        )}
        {!valid ? (
          <p role="alert">Choose a date range of 1–366 days.</p>
        ) : loading ? (
          <p role="status">Loading medicine analytics…</p>
        ) : error ? (
          <div role="alert">
            <p>{error}</p>
            <button
              className="ma-quiet-button"
              onClick={() => setRetry((value) => value + 1)}
            >
              Retry analytics
            </button>
          </div>
        ) : (
          <>
            <div className="ma-summary-row">
              <div>
                <h2 id="ma-heading">
                  {activeName ? name(activeName) + ' · ' : ''}
                  {range === 'custom'
                    ? `${shortDate(from)} – ${shortDate(to)}`
                    : `Last ${range} days`}
                </h2>
                <div className="ma-summary-value">
                  <strong data-testid="medicine-dose-percent">
                    {summary.percent === null ? '—' : summary.percent + '%'}
                  </strong>
                  <span>
                    {summary.total
                      ? `taken (${summary.taken} of ${summary.total} recorded doses)`
                      : 'No doses recorded'}
                  </span>
                </div>
              </div>
              <span className="ma-badge">Recorded</span>
            </div>
            {summary.total === 0 && (
              <p className="ma-empty">Log a dose from Today to start your history.</p>
            )}
            <div
              className={`ma-rhythm ma-rhythm-${range === '7' ? 'week' : count <= 35 ? 'month' : 'matrix'}`}
              role="group"
              aria-label="Tap a day to inspect doses"
            >
              {count > 7 &&
                count <= 35 &&
                ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((letter, index) => (
                  <span className="ma-weekday" key={'weekday' + index}>
                    {letter}
                  </span>
                ))}
              {count > 7 &&
                count <= 35 &&
                Array.from(
                  { length: (new Date(from + 'T12:00:00Z').getUTCDay() + 6) % 7 },
                  (_, index) => <span key={'blank' + index} aria-hidden="true" />,
                )}
              {days.map((day) => {
                const events = daily.get(day) ?? [];
                const status = !events.length
                  ? 'unknown'
                  : events.some((row) => row.data.status !== 'taken')
                    ? 'warning'
                    : 'taken';
                const label = `${shortDate(day)} · ${events.length ? `${events.filter((row) => row.data.status === 'taken').length} of ${events.length} recorded doses taken` : 'No doses recorded'}`;
                return (
                  <button
                    type="button"
                    className="ma-day"
                    key={day}
                    data-state={status}
                    aria-label={label}
                    aria-pressed={selection === day}
                    onClick={() => setSelectedDay(day)}
                  >
                    <span className="ma-day-circle">
                      {range === '7'
                        ? status === 'taken'
                          ? '✓'
                          : status === 'warning'
                            ? '–'
                            : '·'
                        : count <= 35
                          ? Number(day.slice(-2))
                          : ''}
                    </span>
                    {range === '7' && (
                      <span className="ma-weekday">
                        {new Date(day + 'T12:00:00Z').toLocaleDateString(undefined, {
                          weekday: 'narrow',
                          timeZone: 'UTC',
                        })}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            <div className="ma-day-detail">
              <p aria-live="polite">{details}</p>
              <span>{count} days</span>
            </div>
          </>
        )}
      </section>
      <section className="ma-pattern" aria-labelledby="ma-pattern-heading">
        <h2 id="ma-pattern-heading">Bean AI pattern</h2>
        <p>Explore your recorded dose timing and symptoms with Bean.</p>
        <button className="ma-quiet-button" onClick={onAskBean}>
          Ask Bean about this
        </button>
      </section>
      <section className="ma-by-medicine" aria-labelledby="ma-medicines-heading">
        <div className="ma-section-heading">
          <h2 id="ma-medicines-heading">By medicine · Tap to filter</h2>
          {medicine !== 'all' && (
            <button className="ma-reset" onClick={() => setMedicine('all')}>
              Show all
            </button>
          )}
        </div>
        {!valid || loading ? (
          <p>Choose a range to inspect recorded doses.</p>
        ) : error ? (
          <p>Medicine breakdown is unavailable.</p>
        ) : !medicineRows.length ? (
          <p>No medicine dose logs in this range.</p>
        ) : (
          medicineRows.map((row) => {
            const value = stats(logs.filter((log) => log.data.medicationId === row.id));
            return (
              <button
                key={row.id}
                className="ma-medicine-row"
                aria-pressed={medicine === row.id}
                data-dimmed={medicine !== 'all' && medicine !== row.id}
                onClick={() =>
                  setMedicine((current) => (current === row.id ? 'all' : row.id))
                }
              >
                <span>
                  <strong>{name(row)}</strong>
                  <small>
                    {value.taken} of {value.total} recorded doses taken
                    {row.data.timing ? ' · ' + String(row.data.timing) : ''}
                  </small>
                </span>
                <span className="ma-medicine-percent">{value.percent}%</span>
              </button>
            );
          })
        )}
      </section>
      <section className="ma-supply" aria-labelledby="ma-supply-heading">
        <h2 id="ma-supply-heading">Refills &amp; supply</h2>
        <p>Refill counts and remaining supply have not been recorded.</p>
      </section>
    </div>
  );
}
