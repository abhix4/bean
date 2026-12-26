import { Search } from 'lucide-react';
import type { HealthRecord } from '../../../../../packages/shared/src';

export function filterLogs(rows: HealthRecord[], search: string) {
  const query = search.trim().toLowerCase();
  if (!query) return rows;
  return rows.filter((log) =>
    [
      log.checkIn ? 'Mood log' : log.description,
      log.notes,
      log.location,
      log.duration,
      log.checkIn?.mood,
      ...(log.checkIn?.factors ?? []),
    ].some((value) => value?.toLowerCase().includes(query)),
  );
}

export function LogSearch({
  value,
  onChange,
  autoFocus,
}: {
  value: string;
  onChange: (value: string) => void;
  autoFocus?: boolean;
}) {
  return (
    <label className="log-search">
      <Search size={17} aria-hidden="true" />
      <input
        type="search"
        aria-label="Search logs"
        placeholder="Search logs"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoFocus={autoFocus}
      />
    </label>
  );
}
