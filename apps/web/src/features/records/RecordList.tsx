import { SearchSelect } from '../../ui/SearchPicker';
import { dailyChart, fillDailyChart, chartDayLabel } from './daily-chart';
import { useState, useEffect } from 'react';
import { Activity, Trash2, Pencil } from 'lucide-react';
import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Bar,
  XAxis,
  Tooltip,
  Text,
} from 'recharts';
import {
  dateKey,
  type Kind,
  type HealthRecord,
} from '../../../../../packages/shared/src';
import { labels } from './labels';

const display = (r: HealthRecord) =>
  r.description !== undefined
    ? r.intensity == null
      ? 'Personal health log'
      : `Intensity ${r.intensity}/10`
    : r.amountMl !== undefined
      ? `${r.amountMl} ml`
      : r.systolic
        ? `${r.systolic}/${r.diastolic} mmHg`
        : r.marker
          ? `${r.value}${r.unit ? ' ' + r.unit : ' · no unit'}`
          : r.volumeMl != null
            ? `${r.volumeMl} ml`
            : 'Event recorded';

const time = (v: string) =>
  new Date(v).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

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
      fill="#8a977f"
    >
      {chartDayLabel(String(payload.value))}
    </Text>
  );
}

export function RecordList({
  rows,
  kind,
  period,
  view = 'both',
  marker = '',
  onMarkerChange = () => {},
  edit,
  remove,
  loading = false,
  highlightedId,
  onOpenReport,
  onShowAll,
  zone = Intl.DateTimeFormat().resolvedOptions().timeZone,
}: {
  rows: HealthRecord[];
  view?: 'analytics' | 'history' | 'both';
  kind: Kind;
  period: string;
  marker?: string;
  onMarkerChange?: (marker: string) => void;
  edit: (r: HealthRecord) => void;
  remove: (r: HealthRecord) => Promise<void>;
  zone?: string;
  loading?: boolean;
  highlightedId?: string | null;
  onShowAll?: () => void;
  onOpenReport?: (id: string) => void;
}) {
  const [selectedUnit, setSelectedUnit] = useState(''),
    [selectedSpecimen, setSelectedSpecimen] = useState('');
  useEffect(() => {
    setSelectedUnit('');
  }, [marker]);
  if (loading)
    return (
      <p
        className="[padding:25px] text-[#929d87] text-[length:var(--type-label)]"
        role="status"
      >
        Loading your records…
      </p>
    );
  const days =
    period === 'Day' ? 1 : period === 'Week' ? 7 : period === 'Month' ? 30 : Infinity;
  const filtered = rows.filter(
    (r) =>
      (kind !== 'labs' || !marker || r.marker === marker) &&
      (period === 'All' ||
        (dateKey(r.measuredAt, zone) >=
          dateKey(new Date(Date.now() - (days - 1) * 86400000).toISOString(), zone) &&
          dateKey(r.measuredAt, zone) <= dateKey(new Date().toISOString(), zone))),
  );
  const chartRows = kind === 'logs' || (kind === 'labs' && !marker) ? [] : filtered;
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
  const today = dateKey(new Date().toISOString(), zone);
  const rangeStart =
    period === 'Day'
      ? today
      : period === 'Week'
        ? dateKey(new Date(Date.now() - 6 * 86400000).toISOString(), zone)
        : period === 'Month'
          ? dateKey(new Date(Date.now() - 29 * 86400000).toISOString(), zone)
          : null;
  const chart =
    recordedChart.length && rangeStart
      ? fillDailyChart(recordedChart, rangeStart, today)
      : recordedChart;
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
        <div
          className={`
  flex items-center justify-between text-[length:var(--type-label)] text-[#8c9683] mb-[15px]
  [&_input]:w-[155px] [&_input]:[margin:0]
`}
        >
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
        <div className="block mb-[15px]">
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
        <div className="[padding:20px_0] [&_>_span]:text-[length:var(--type-label)] [&_>_span]:text-[#8a977f]">
          <span>
            {kind === 'labs'
              ? `${marker} · ${unit || 'no unit'}${specimen ? ' · ' + specimen : ''}`
              : labels[kind]}
            {' · '}
            {kind === 'urine'
              ? 'Daily frequency (recorded events)'
              : kind === 'fluids'
                ? 'Daily recorded total (ml)'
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
          <ResponsiveContainer width="100%" height={150}>
            <ComposedChart data={chart}>
              <defs>
                <linearGradient id="sage" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor="#7b9e89" stopOpacity={0.3} />
                  <stop offset="100%" stopColor="#7b9e89" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis
                dataKey="day"
                ticks={chartTicks}
                tick={ChartAxisTick}
                interval={0}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip />
              {kind === 'fluids' || kind === 'urine' ? (
                <Bar
                  dataKey="value"
                  fill="#171717"
                  maxBarSize={32}
                  radius={[6, 6, 0, 0]}
                />
              ) : (
                <Area
                  type="linear"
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
            className={`
  flex items-center gap-[9px] [padding:18px_0] [border-bottom:1px_solid_#e5e9de]
  [&_>_div]:flex [&_>_div]:flex-col [&_>_div]:gap-[7px] [&_>_div]:flex-1
  [&_b]:text-[length:var(--type-label)] [&_b]:font-[500] [&_strong]:text-[length:var(--type-subtitle)] [&_strong]:font-[500]
  [&_span]:text-[length:var(--type-label)] [&_span]:text-[#939c89] [&_button]:[padding:10px]
  [&_button]:text-[#8e9b83]
`}
            key={r.id}
            id={'lab-record-' + r.id}
            data-highlighted={r.id === highlightedId}
          >
            <div>
              <b>{r.description || r.marker || labels[kind]}</b>
              <strong>{display(r)}</strong>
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
                  className="cursor-pointer text-left text-[length:var(--type-label)] text-[#627f58] underline"
                  onClick={() => onOpenReport(r.reportId!)}
                >
                  View source report
                </button>
              )}
              <span>
                {new Date(r.measuredAt).toLocaleDateString()} · {time(r.measuredAt)}
              </span>
            </div>
            <button
              className={`
  cursor-pointer touch-manipulation outline-offset-4 disabled:opacity-[0.45]
  disabled:cursor-wait
`}
              aria-label="Edit entry"
              onClick={() => edit(r)}
            >
              <Pencil size={16} />
            </button>
            <button
              className={`
  cursor-pointer touch-manipulation outline-offset-4 disabled:opacity-[0.45]
  disabled:cursor-wait
`}
              aria-label="Delete entry"
              onClick={() => void remove(r)}
            >
              <Trash2 size={16} />
            </button>
          </div>
        ))
      ) : !filtered.length || (view === 'analytics' && !chart.length) ? (
        <div
          className={`
  text-center [padding:28px_8px] text-[#92a184] [&_>_svg]:[margin:auto_auto_10px]
  [&_p]:text-[length:var(--type-label)] [&_p]:text-[#7e8977] [&_p]:leading-[1.8] [&_span]:block
  [&_span]:text-[length:var(--type-label)] [&_span]:mt-[3px] [&_span]:text-[#a0a794] [&_h3]:text-[length:var(--type-label)]
  [&_h3]:[margin:10px_0]
`}
        >
          <Activity size={28} />
          <h3>
            {rows.length
              ? 'No entries match these filters.'
              : kind === 'logs'
                ? 'Your health log is ready when you need it.'
                : 'Your story starts with one entry.'}
          </h3>
          {rows.length ? (
            <>
              <button
                className="mt-[12px] cursor-pointer rounded-[8px] border border-[#dce5d5] px-[12px] py-[9px] text-[length:var(--type-label)] text-[#607756]"
                onClick={() => onShowAll?.()}
              >
                Show all dates
              </button>
              {kind === 'labs' && marker && (
                <button
                  className="mt-[12px] ml-[8px] cursor-pointer rounded-[8px] border border-[#dce5d5] px-[12px] py-[9px] text-[length:var(--type-label)] text-[#607756]"
                  onClick={() => {
                    onMarkerChange('');
                    setSelectedUnit('');
                  }}
                >
                  Show all biomarkers
                </button>
              )}
            </>
          ) : (
            <p>
              {kind === 'labs'
                ? 'Add a result here, or review a report in Lab reports.'
                : kind === 'logs'
                  ? 'Add an entry whenever you want to remember a health event.'
                  : 'No records in this period. Add a measurement whenever you’re ready.'}
            </p>
          )}
        </div>
      ) : null}
    </>
  );
}
