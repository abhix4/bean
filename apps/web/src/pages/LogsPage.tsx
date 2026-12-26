import { useState } from 'react';
import { LogSearch, filterLogs } from '../features/logs/LogSearch';
import { ChevronLeft, Plus } from 'lucide-react';
import type { HealthRecord } from '../../../../packages/shared/src';
import { type Period, PeriodFilter } from '../features/records/PeriodFilter';
import { RecordList } from '../features/records/RecordList';
import { recordDateRange } from '../features/records/record-dates';

export function LogsPage({
  rows,
  highlightedRecord,
  loading,
  timezone,
  logPeriod,
  setLogPeriod,
  onBack,
  onLog,
  onRemove,
}: {
  rows: HealthRecord[];
  highlightedRecord: string | null;
  loading: boolean;
  timezone: string;
  logPeriod: Period;
  setLogPeriod: (period: Period) => void;
  onBack: () => void;
  onLog: (record?: HealthRecord) => void;
  onRemove: (record: HealthRecord) => Promise<void>;
}) {
  const [search, setSearch] = useState('');
  const results = filterLogs(rows, search);
  return (
    <>
      <header className="records-heading">
        <button
          type="button"
          className="circle-action"
          aria-label="Back"
          onClick={onBack}
        >
          <ChevronLeft size={21} />
        </button>
        <h1>Logs</h1>
        <button className="stitch-header-action" onClick={() => onLog()}>
          <Plus size={16} /> New log
        </button>
      </header>
      <div className="exact-record-context log-filters">
        <LogSearch value={search} onChange={setSearch} />
        <PeriodFilter
          value={logPeriod}
          onChange={setLogPeriod}
          label="Filter logs by period"
        />
      </div>
      {!loading && search.trim() && !results.length ? (
        <p role="status" className="record-empty">
          No matching logs
        </p>
      ) : (
        <RecordList
          rows={results}
          highlightedId={highlightedRecord}
          kind="logs"
          onAdd={() => onLog()}
          dateRange={logPeriod === 'All' ? null : recordDateRange(logPeriod, timezone)}
          onShowAll={() => setLogPeriod('All')}
          zone={timezone}
          loading={loading}
          edit={onLog}
          remove={onRemove}
        />
      )}
    </>
  );
}
