import { SearchSelect } from '../../ui/SearchPicker';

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
