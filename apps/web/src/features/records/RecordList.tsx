import { PageLoader } from '../../ui/PageLoader';
import { MoodLogSummary } from '../logs/MoodFace';
import { SearchSelect } from '../../ui/SearchPicker';
import { dailyChart, fillDailyChart, chartDayLabel } from './daily-chart';
import { useState, useEffect } from 'react';
import { Activity, Trash2, Pencil, Plus } from 'lucide-react';
import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Line,
  Tooltip,
  Text,
} from 'recharts';
import {
  dateKey,
  type Kind,
  type HealthRecord,
} from '../../../../../packages/shared/src';
import { labels } from './labels';
import { dateRangeLength, type DateRange } from './record-dates';

const display = (r: HealthRecord) =>
  r.description !== undefined
    ? r.description
    : r.amountMl !== undefined
      ? `${r.amountMl} ml`
      : r.systolic
        ? `${r.systolic}/${r.diastolic} mmHg`
        : r.marker
          ? `${r.value}${r.unit ? ' ' + r.unit : ' · no unit'}`
          : r.volumeMl != null
            ? `${r.volumeMl} ml`
            : 'Entry recorded';

const time = (v: string, timeZone: string) =>
  new Date(v).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', timeZone });

function ChartAxisTick({
  x,
  y,
  payload,
  index,
  visibleTicksCount,
}: {
  x?: number | string;
  y?: number | string;
  payload?: { value?: string | number };
  index?: number;
  visibleTicksCount?: number;
}) {
  if (x == null || y == null || payload?.value == null) return null;
  const first = index === 0;
  const last = index === (visibleTicksCount ?? 1) - 1;
  return (
    <Text
      x={Number(x)}
      y={Number(y)}
      textAnchor={first ? 'start' : last ? 'end' : 'middle'}
      verticalAnchor="start"
      className="recharts-cartesian-axis-tick-value"
      fill="var(--muted)"
      fontSize={12}
    >
      {chartDayLabel(String(payload.value))}
    </Text>
  );
}

export function RecordList({
  rows,
  kind,
  dateRange,
  view = 'both',
  marker = '',
  onMarkerChange = () => {},
  edit,
  remove,
  loading = false,
  highlightedId,
  onOpenReport,
  onAdd,
  onShowAll,
  zone = Intl.DateTimeFormat().resolvedOptions().timeZone,
}: {
  rows: HealthRecord[];
  view?: 'analytics' | 'history' | 'both';
  kind: Kind;
  dateRange: DateRange | null;
  marker?: string;
  onMarkerChange?: (marker: string) => void;
  edit: (r: HealthRecord) => void;
  remove: (r: HealthRecord) => Promise<void>;
  zone?: string;
  loading?: boolean;
  highlightedId?: string | null;
  onAdd: () => void;
  onShowAll?: () => void;
  onOpenReport?: (id: string) => void;
}) {
  const [selectedUnit, setSelectedUnit] = useState(''),
    [selectedSpecimen, setSelectedSpecimen] = useState('');
  useEffect(() => {
    setSelectedUnit('');
  }, [marker]);
  if (loading) return <PageLoader inline label="Loading your records" />;
  const filtered = rows.filter((record) => {
    if (kind === 'labs' && marker && record.marker !== marker) return false;
    if (!dateRange) return true;
    const day = dateKey(record.measuredAt, zone);
    return day >= dateRange.from && day <= dateRange.to;
  });
  const chartRows =
    view === 'history' || kind === 'logs' || (kind === 'labs' && !marker) ? [] : filtered;
  const units = [...new Set(chartRows.map((r) => r.unit ?? ''))];
  const unit = units.includes(selectedUnit) ? selectedUnit : units[0];
  const unitRows = chartRows.filter((r) => kind !== 'labs' || (r.unit ?? '') === unit);
  const specimens = [...new Set(unitRows.map((r) => r.specimenType ?? ''))];
  const specimen = specimens.includes(selectedSpecimen) ? selectedSpecimen : specimens[0];
  const recordedChart =
    kind === 'logs'
      ? []
      : dailyChart(
          unitRows.filter((r) => kind !== 'labs' || (r.specimenType ?? '') === specimen),
          kind,
          zone,
        );
  const chart =
    recordedChart.length && dateRange && dateRangeLength(dateRange) <= 90
      ? fillDailyChart(recordedChart, dateRange.from, dateRange.to)
      : recordedChart;
  const chartUnit =
    kind === 'fluids'
      ? 'mL'
      : kind === 'urine'
        ? 'events'
        : kind === 'blood-pressure'
          ? 'mmHg'
          : unit;
  const chartTicks = chart.length
    ? [
        ...new Set([
          chart[0].day,
          chart[Math.floor((chart.length - 1) / 2)].day,
          chart[chart.length - 1].day,
        ]),
      ]
    : [];
  return (
    <>
      {kind === 'labs' && units.length > 1 && (
        <div className="record-unit">
          Chart unit
          <SearchSelect
            label="Chart unit"
            value={unit}
            onChange={setSelectedUnit}
            options={units.map((unit) => ({
              value: unit,
              label: unit || 'No unit reported',
            }))}
          />
        </div>
      )}
      {kind === 'labs' && specimens.length > 1 && (
        <div className="record-unit">
          Chart specimen
          <SearchSelect
            label="Chart specimen"
            value={specimen}
            onChange={setSelectedSpecimen}
            options={specimens.map((item) => ({
              value: item,
              label: item || 'Not recorded',
            }))}
          />
        </div>
      )}
      {view !== 'history' && chart.length > 0 && (
        <div className="record-figure">
          <span>
            {kind === 'labs'
              ? `${marker} · ${unit || 'no unit'}${specimen ? ' · ' + specimen : ''}`
              : labels[kind]}
            {' · '}
            {kind === 'urine'
              ? 'Daily frequency (recorded events)'
              : kind === 'fluids'
                ? 'Daily recorded total (mL)'
                : 'Latest reading each day'}
          </span>
          <div className="stitch-record-summary">
            <strong>
              {kind === 'fluids'
                ? filtered
                    .reduce((total, row) => total + (row.amountMl ?? 0), 0)
                    .toLocaleString()
                : kind === 'urine'
                  ? filtered.length
                  : kind === 'blood-pressure'
                    ? `${recordedChart.at(-1)?.systolic ?? '—'}/${recordedChart.at(-1)?.diastolic ?? '—'}`
                    : (recordedChart.at(-1)?.value ?? '—')}
            </strong>
            <span>
              {kind === 'fluids'
                ? 'mL recorded'
                : kind === 'urine'
                  ? 'recorded events'
                  : kind === 'blood-pressure'
                    ? 'mmHg · latest recorded'
                    : `${unit || 'no unit'} · latest recorded`}
            </span>
          </div>
          {kind === 'blood-pressure' && (
            <div className="record-legend">
              <span>Systolic</span>
              <span>Diastolic</span>
            </div>
          )}
          <ResponsiveContainer width="100%" height={200}>
            <ComposedChart
              data={chart}
              margin={{ top: 10, right: 8, bottom: 0, left: 0 }}
            >
              <CartesianGrid
                vertical={false}
                stroke="var(--outline)"
                strokeDasharray="3 4"
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 11, fill: 'var(--muted)' }}
                width="auto"
                tickCount={5}
                allowDecimals={kind === 'labs'}
              />
              <XAxis
                dataKey="day"
                ticks={chartTicks}
                tick={ChartAxisTick}
                interval={0}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={{
                  borderRadius: 12,
                  borderColor: 'var(--outline)',
                  fontSize: 13,
                }}
                cursor={{ fill: '#00000006' }}
                labelFormatter={(day) => chartDayLabel(String(day))}
                formatter={(reading, name) => [
                  String(reading) + (chartUnit ? ' ' + chartUnit : ''),
                  name === 'value' ? marker || labels[kind] : name,
                ]}
              />
              {kind === 'fluids' || kind === 'urine' ? (
                <Bar
                  dataKey="value"
                  isAnimationActive={false}
                  fill="#171717"
                  maxBarSize={32}
                  radius={[6, 6, 0, 0]}
                />
              ) : kind === 'blood-pressure' ? (
                <>
                  <Line
                    dataKey="systolic"
                    isAnimationActive={false}
                    name="Systolic"
                    stroke="#171717"
                    strokeWidth={2}
                    dot={{ r: 3 }}
                  />
                  <Line
                    dataKey="diastolic"
                    isAnimationActive={false}
                    name="Diastolic"
                    stroke="#737373"
                    strokeWidth={2}
                    strokeDasharray="5 4"
                    dot={{ r: 3, strokeDasharray: 'none' }}
                  />
                </>
              ) : (
                <Area
                  type="linear"
                  isAnimationActive={false}
                  dot={{ r: 3 }}
                  connectNulls={false}
                  dataKey="value"
                  stroke="#171717"
                  fill="#f0f0f0"
                  strokeWidth={2}
                />
              )}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}
      {view !== 'analytics' && filtered.length ? (
        filtered.map((r) => (
          <div
            className="record-entry"
            key={r.id}
            id={'lab-record-' + r.id}
            data-highlighted={r.id === highlightedId}
          >
            <div>
              {r.checkIn ? (
                <MoodLogSummary record={r} zone={zone} />
              ) : (
                <>
                  {kind !== 'logs' && <b>{r.marker || labels[kind]}</b>}
                  <strong>{display(r)}</strong>
                  {kind === 'logs' && r.intensity != null && (
                    <span>Intensity {r.intensity}/10</span>
                  )}
                  {kind === 'labs' && r.specimenType && <span>{r.specimenType}</span>}
                  {kind === 'logs' && r.location && <span>Location: {r.location}</span>}
                  {kind === 'logs' && r.duration && <span>Duration: {r.duration}</span>}
                  {kind === 'logs' && r.notes && <span>Note: {r.notes}</span>}
                  {r.sourceType?.startsWith('report') && (
                    <span>
                      Imported from a user-reviewed report
                      {r.sourceType === 'report_edited' ? ' · edited afterward' : ''}
                      {!r.reportId ? ' · original deleted' : ''}
                    </span>
                  )}
                  {r.reportId && onOpenReport && (
                    <button
                      className="record-source"
                      onClick={() => onOpenReport(r.reportId!)}
                    >
                      View source report
                    </button>
                  )}
                  <span>
                    {new Date(r.measuredAt).toLocaleDateString(undefined, {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                      timeZone: zone,
                    })}{' '}
                    · {time(r.measuredAt, zone)}
                  </span>
                </>
              )}
            </div>
            <button
              className={`
  cursor-pointer touch-manipulation outline-offset-4 disabled:opacity-[0.45]
  disabled:cursor-wait
`}
              aria-label={kind === 'logs' ? 'Edit log' : 'Edit entry'}
              onClick={() => edit(r)}
            >
              <Pencil size={16} />
            </button>
            <button
              className={`
  cursor-pointer touch-manipulation outline-offset-4 disabled:opacity-[0.45]
  disabled:cursor-wait
`}
              aria-label={kind === 'logs' ? 'Delete log' : 'Delete entry'}
              onClick={() => void remove(r)}
            >
              <Trash2 size={16} />
            </button>
          </div>
        ))
      ) : !filtered.length || (view === 'analytics' && !chart.length) ? (
        <div className="record-empty">
          <Activity size={26} aria-hidden="true" />
          <h3>
            {kind === 'logs'
              ? rows.length
                ? 'No logs in this period'
                : 'No logs yet'
              : rows.length
                ? 'No matching entries'
                : 'No entries yet'}
          </h3>
          {rows.length ? (
            <>
              {onShowAll && <button onClick={onShowAll}>Show all dates</button>}
              {kind === 'labs' && marker && (
                <button onClick={() => onMarkerChange('')}>Show all biomarkers</button>
              )}
            </>
          ) : (
            <>
              <p>
                {kind === 'labs'
                  ? 'Add a lab result or upload a report in Documents.'
                  : kind === 'logs'
                    ? 'Log your mood or describe how you feel.'
                    : 'Your measurements will appear here as you log them.'}
              </p>
              <button onClick={onAdd}>
                <Plus size={16} /> {kind === 'logs' ? 'Add your first log' : 'Add entry'}
              </button>
            </>
          )}
        </div>
      ) : null}
    </>
  );
}
