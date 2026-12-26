import type { ReactNode } from 'react';
import { ChartColumn, Files, History, Plus } from 'lucide-react';
import { ViewTabs } from '../ui/ViewTabs';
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

export type MeasurementView = 'analytics' | 'history';
type RecordView = MeasurementView | 'documents';

type MeasurementProps = {
  rows: Record<Kind, HealthRecord[]>;
  loading: boolean;
  timezone: string;
  category: Kind;
  setCategory: (kind: Kind) => void;
  period: RecordPeriod;
  setPeriod: (period: RecordPeriod) => void;
  customRange: DateRange | null;
  setCustomRange: (range: DateRange) => void;
  labMarker: string;
  trackedLabMarkers: string[] | null;
  setLabMarker: (marker: string) => void;
  highlightedRecord: string | null;
  onLog: (kind: Kind, record?: HealthRecord) => void;
  onOpenLogs: () => void;
  onOpenReport: (id: string) => void;
  onRemove: (record: HealthRecord) => Promise<void>;
};

export function RecordsPage({
  recordView,
  setRecordView,
  documents,
  ...measurements
}: MeasurementProps & {
  recordView: RecordView;
  setRecordView: (view: RecordView) => void;
  documents: ReactNode;
}) {
  return (
    <div className="exact-records">
      <header className="records-heading">
        <h1>Records</h1>
        {recordView !== 'documents' && (
          <button
            type="button"
            className="circle-action"
            aria-label="Log"
            title="Log a measurement"
            onClick={() => measurements.onLog(measurements.category)}
          >
            <Plus size={21} />
          </button>
        )}
      </header>
      <ViewTabs
        label="Record view"
        value={recordView}
        onChange={setRecordView}
        options={[
          ['analytics', 'Analytics', ChartColumn],
          ['history', 'History', History],
          ['documents', 'Documents', Files],
        ]}
      />
      {recordView === 'documents' ? (
        documents
      ) : (
        <Measurements
          {...measurements}
          recordView={recordView}
          showHistory={() => setRecordView('history')}
        />
      )}
    </div>
  );
}

function Measurements({
  showHistory,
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
  labMarker,
  trackedLabMarkers,
  setLabMarker,
  highlightedRecord,
  onLog,
  onOpenLogs,
  onOpenReport,
  onRemove,
}: MeasurementProps & { recordView: MeasurementView; showHistory: () => void }) {
  const labMarkerOptions = [
    ...new Set([
      ...rows.labs
        .map((record) => record.marker)
        .filter((marker): marker is string => !!marker),
      ...markers,
      ...(trackedLabMarkers ?? []),
    ]),
  ];
  const labMarkerValue = labMarkerOptions.includes(labMarker)
    ? labMarker
    : recordView === 'analytics'
      ? (rows.labs[0]?.marker ?? '')
      : '';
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
    <>
      <div className="record-filters">
        <div className="exact-category-pills" aria-label="Record categories">
          {(
            [
              ['fluids', 'Fluids & output'],
              ['blood-pressure', 'BP'],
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
          <button onClick={onOpenLogs}>Logs</button>
        </div>
        <div className="exact-record-context">
          <span>
            {rows[category].length} {rows[category].length === 1 ? 'entry' : 'entries'}{' '}
            total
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
                onChange={(event) =>
                  setCustomRange({ ...range, from: event.target.value })
                }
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
        {category !== 'blood-pressure' && (
          <div
            className="exact-parameters"
            aria-label={category === 'labs' ? 'Biomarker' : 'Measurement types'}
          >
            {category === 'labs' && recordView === 'history' && (
              <button aria-pressed={!labMarkerValue} onClick={() => setLabMarker('')}>
                All
              </button>
            )}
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
              : (['fluids', 'urine'] as const).map((value) => (
                  <button
                    key={value}
                    aria-pressed={category === value}
                    onClick={() => setCategory(value)}
                  >
                    {value === 'fluids' ? 'Fluids' : labels[value]}
                  </button>
                ))}
          </div>
        )}
      </div>
      {!rangeError && (
        <RecordList
          view={recordView}
          onAdd={() => onLog(category)}
          key={category}
          marker={category === 'labs' ? labMarkerValue : ''}
          onMarkerChange={(next) => {
            setLabMarker(next);
            if (!next) showHistory();
          }}
          onShowAll={() => {
            const recorded = recordedDateRange(rows[category], timezone);
            if (recorded) {
              setCustomRange(recorded);
              setPeriod('Custom');
            }
          }}
          rows={rows[category]}
          highlightedId={highlightedRecord}
          onOpenReport={onOpenReport}
          loading={loading}
          kind={category}
          dateRange={range}
          zone={timezone}
          edit={(record) => onLog(category, record)}
          remove={onRemove}
        />
      )}
    </>
  );
}
