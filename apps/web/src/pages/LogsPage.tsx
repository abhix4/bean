import { Plus } from 'lucide-react';
import type { HealthRecord } from '../../../../packages/shared/src';
import { type Period, PeriodFilter } from '../features/records/PeriodFilter';
import { RecordList } from '../features/records/RecordList';
import { recordDateRange } from '../features/records/record-dates';

export function LogsPage({
  rows,
  loading,
  timezone,
  logPeriod,
  setLogPeriod,
  onLog,
  onRemove,
}: {
  rows: HealthRecord[];
  loading: boolean;
  timezone: string;
  logPeriod: Period;
  setLogPeriod: (period: Period) => void;
  onLog: (record?: HealthRecord) => void;
  onRemove: (record: HealthRecord) => Promise<void>;
}) {
  return (
    <>
      <header className="bean-records-heading">
        <h1>Logs</h1>
        <p>Keep track of changes in how you feel and other health events.</p>
      </header>
      <p className="mb-[18px] text-[length:var(--type-label)] leading-[1.8] text-[#8a9681]">
        Record anything you want to remember, such as palpitations, dehydration, or a side
        effect. These are personal notes, not a medical assessment.
      </p>
      <div
        data-ui="section-heading"
        className="flex items-center justify-between [margin:20px_0_14px] gap-[10px]"
      >
        <h2 className="font-[family-name:var(--font-ui)] text-[length:var(--type-label)] font-[700]">
          Log history
        </h2>
        <button
          className="flex items-center gap-[4px] rounded-[8px] bg-[#607e5c] [padding:8px_10px] text-[length:var(--type-label)] text-white"
          onClick={() => onLog()}
        >
          <Plus size={15} />
          Log event
        </button>
      </div>
      <div className="mb-[18px]">
        <PeriodFilter
          value={logPeriod}
          onChange={setLogPeriod}
          label="Filter logs by period"
        />
      </div>
      <RecordList
        key="logs"
        rows={rows}
        kind="logs"
        dateRange={logPeriod === 'All' ? null : recordDateRange(logPeriod, timezone)}
        onShowAll={() => setLogPeriod('All')}
        zone={timezone}
        loading={loading}
        edit={onLog}
        remove={onRemove}
      />
    </>
  );
}
