import { Plus } from 'lucide-react';
import { markers, type Kind, type HealthRecord } from '../../../../packages/shared/src';
import { RecordPeriodFilter } from '../features/records/PeriodFilter';
import { labels } from '../features/records/labels';
import { RecordList } from '../features/records/RecordList';
import {
  dateRangeLength,
  recordedDateRange,
  recordDateRange,
  type DateRange,
  type RecordPeriod,
} from '../features/records/record-dates';

export function RecordsPage({
  rows,
  loading,
  timezone,
  category,
  setCategory,
  period,
  setPeriod,
  customRange,
  setCustomRange,
  recordView,
  setRecordView,
  labMarker,
  trackedLabMarkers,
  setLabMarker,
  highlightedLab,
  onLog,
  onOpenLogs,
  onOpenReport,
  onRemove,
}: {
  rows: Record<Kind, HealthRecord[]>;
  loading: boolean;
  timezone: string;
  category: Kind;
  setCategory: (kind: Kind) => void;
  period: RecordPeriod;
  setPeriod: (period: RecordPeriod) => void;
  customRange: DateRange | null;
  setCustomRange: (range: DateRange) => void;
  recordView: 'analytics' | 'history';
  setRecordView: (view: 'analytics' | 'history') => void;
  labMarker: string;
  trackedLabMarkers: string[] | null;
  setLabMarker: (marker: string) => void;
  highlightedLab: string | null;
  onLog: (kind: Kind, record?: HealthRecord) => void;
  onOpenLogs: () => void;
  onOpenReport: (id: string) => void;
  onRemove: (record: HealthRecord) => Promise<void>;
}) {
  const labMarkerOptions = [
    ...new Set([
      ...rows.labs
        .map((record) => record.marker)
        .filter((marker): marker is string => !!marker),
      ...markers,
      ...(trackedLabMarkers ?? []),
    ]),
  ];
  const labMarkerValue = labMarkerOptions.includes(labMarker) ? labMarker : '';
  const range =
    period === 'Custom'
      ? (customRange ?? recordDateRange('Week', timezone))
      : recordDateRange(period, timezone);
  const rangeError =
    !range.from || !range.to
      ? 'Choose a start and end date.'
      : !(dateRangeLength(range) > 0)
        ? 'The end date must be on or after the start date.'
        : '';

  return (
    <div className="exact-records">
      <header className="bean-records-heading">
        <h1>Records</h1>
        <p>Logs, labs &amp; patterns</p>
        <button className="stitch-header-action" onClick={() => onLog(category)}>
          <Plus size={16} /> Log
        </button>
      </header>
      <div className="bean-records-navigation">
        <div className="stitch-view-tabs" role="tablist" aria-label="Record view">
          {(['analytics', 'history'] as const).map((view) => (
            <button
              key={view}
              role="tab"
              aria-selected={recordView === view}
              onClick={() => setRecordView(view)}
            >
              {view === 'analytics' ? 'Analytics' : 'History'}
            </button>
          ))}
        </div>
        <div className="exact-category-pills" aria-label="Record categories">
          {(
            [
              ['fluids', 'Fluids & output'],
              ['blood-pressure', 'Vitals & symptoms'],
              ['labs', 'Labs'],
            ] as const
          ).map(([value, text]) => (
            <button
              key={value}
              aria-pressed={
                value === 'fluids'
                  ? category === 'fluids' || category === 'urine'
                  : category === value
              }
              onClick={() => setCategory(value)}
            >
              {text}
            </button>
          ))}
        </div>
      </div>
      <div className="exact-record-context">
        <span>
          {category === 'labs'
            ? 'Labs'
            : category === 'blood-pressure'
              ? 'Vitals & symptoms'
              : 'Fluids & output'}{' '}
          · {rows[category].length} entries
        </span>
        <RecordPeriodFilter
          value={period}
          onChange={(next) => {
            if (next === 'Custom' && !customRange) setCustomRange(range);
            setPeriod(next);
          }}
        />
      </div>
      {period === 'Custom' && (
        <div className="mt-3 grid grid-cols-2 gap-3">
          <label className="min-w-0">
            Start date
            <input
              className="block w-full min-w-0 p-2"
              type="date"
              value={range.from}
              onChange={(event) => setCustomRange({ ...range, from: event.target.value })}
            />
          </label>
          <label className="min-w-0">
            End date
            <input
              className="block w-full min-w-0 p-2"
              type="date"
              value={range.to}
              onChange={(event) => setCustomRange({ ...range, to: event.target.value })}
            />
          </label>
          {rangeError && (
            <p className="col-span-2" role="status">
              {rangeError}
            </p>
          )}
        </div>
      )}
      <div
        className="bean-measurement-types exact-parameters"
        aria-label={category === 'labs' ? 'Biomarker' : 'Measurement types'}
      >
        {category === 'labs'
          ? labMarkerOptions.map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={labMarkerValue === m}
                onClick={() => setLabMarker(m)}
              >
                {m}
              </button>
            ))
          : (category === 'fluids' || category === 'urine'
              ? ['fluids', 'urine']
              : ['blood-pressure', 'logs']
            ).map((value) => {
              const k = value as Kind;
              return (
                <button
                  key={k}
                  aria-pressed={category === k}
                  onClick={() => {
                    if (k === 'logs') onOpenLogs();
                    else setCategory(k);
                  }}
                >
                  {k === 'fluids'
                    ? 'Fluids'
                    : k === 'blood-pressure'
                      ? 'BP'
                      : k === 'logs'
                        ? 'Symptoms'
                        : labels[k]}
                </button>
              );
            })}
      </div>
      {!rangeError && (
        <RecordList
          view={recordView}
          key={category}
          marker={labMarkerValue}
          onMarkerChange={setLabMarker}
          onShowAll={() => {
            const recorded = recordedDateRange(rows[category], timezone);
            if (recorded) {
              setCustomRange(recorded);
              setPeriod('Custom');
            }
          }}
          rows={rows[category]}
          highlightedId={highlightedLab}
          onOpenReport={onOpenReport}
          loading={loading}
          kind={category}
          dateRange={range}
          zone={timezone}
          edit={(record) => onLog(category, record)}
          remove={onRemove}
        />
      )}
    </div>
  );
}
