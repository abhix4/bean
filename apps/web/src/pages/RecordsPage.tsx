import { Plus } from 'lucide-react';
import { markers, type Kind, type HealthRecord } from '../../../../packages/shared/src';
import { PeriodFilter, type Period } from '../features/records/PeriodFilter';
import { labels } from '../features/records/labels';
import { RecordList } from '../features/records/RecordList';

export function RecordsPage({
  rows,
  loading,
  timezone,
  category,
  setCategory,
  period,
  setPeriod,
  recordView,
  setRecordView,
  labMarker,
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
  period: Period;
  setPeriod: (period: Period) => void;
  recordView: 'analytics' | 'history';
  setRecordView: (view: 'analytics' | 'history') => void;
  labMarker: string;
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
    ]),
  ];
  const labMarkerValue = labMarkerOptions.includes(labMarker) ? labMarker : '';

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
              onClick={() => {
                setCategory(value);
                if (value === 'labs') setPeriod('All');
              }}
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
        <PeriodFilter
          label="Filter records by period"
          value={period}
          onChange={setPeriod}
        />
      </div>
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
      <RecordList
        view={recordView}
        key={category}
        marker={labMarkerValue}
        onMarkerChange={setLabMarker}
        onShowAll={() => setPeriod('All')}
        rows={rows[category]}
        highlightedId={highlightedLab}
        onOpenReport={onOpenReport}
        loading={loading}
        kind={category}
        period={period}
        zone={timezone}
        edit={(record) => onLog(category, record)}
        remove={onRemove}
      />
    </div>
  );
}
