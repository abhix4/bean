import { SearchSelect } from '../../ui/SearchPicker';
import type { RecordPeriod } from './record-dates';

const periods = [
  { value: 'Day', label: 'Today' },
  { value: 'Week', label: 'Last 7 days' },
  { value: 'Month', label: 'Last 30 days' },
  { value: 'All', label: 'All time' },
] as const;

export type Period = (typeof periods)[number]['value'];

export function PeriodFilter({
  value,
  onChange,
  label,
}: {
  value: Period;
  onChange: (period: Period) => void;
  label: string;
}) {
  return (
    <SearchSelect
      label={label}
      value={value}
      onChange={(period) => onChange(period as Period)}
      options={periods}
    />
  );
}

export function RecordPeriodFilter({
  value,
  onChange,
}: {
  value: RecordPeriod;
  onChange: (period: RecordPeriod) => void;
}) {
  return (
    <SearchSelect
      label="Filter records by period"
      value={value}
      onChange={(period) => onChange(period as RecordPeriod)}
      options={[
        { value: 'Week', label: '7 days' },
        { value: 'Month', label: '30 days' },
        { value: 'Quarter', label: '90 days' },
        { value: 'Custom', label: 'Custom' },
      ]}
    />
  );
}
