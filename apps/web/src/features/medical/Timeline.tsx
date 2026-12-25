import { SearchSelect } from '../../ui/SearchPicker';
import { useState } from 'react';
import { Clock } from 'lucide-react';
import { type TimelineEntry } from '../../../../../packages/shared/src/medical';
import { type List } from './client';
import { useLoad } from './hooks';
import { label } from './labels';
import { Loading, Empty, Pages } from './MedicalStates';
import { OriginalDocument } from './OriginalDocument';

export function Timeline() {
  const [page, setPage] = useState(1),
    [from, setFrom] = useState(''),
    [to, setTo] = useState(''),
    [type, setType] = useState('');
  const list = useLoad<List<TimelineEntry>>(
    'medical-timeline?limit=25&page=' +
      page +
      (from ? '&from=' + from : '') +
      (to ? '&to=' + to : '') +
      (type ? '&type=' + type : ''),
  );
  return (
    <>
      <div className="bean-medical-heading">
        <span>
          <Clock size={20} />
        </span>
        <div>
          <h2>Health history</h2>
          <p>Your records through time.</p>
        </div>
      </div>
      <details className="bean-medical-card">
        <summary>Filter history</summary>
        <div>
          Event type
          <SearchSelect
            label="Event type"
            value={type}
            onChange={(value) => {
              setType(value);
              setPage(1);
            }}
            options={[
              { value: '', label: 'All events' },
              ...[
                'document',
                'laboratory',
                'prescription',
                'medications',
                'test_orders',
                'appointments',
                'treatment_events',
              ].map((value) => ({ value, label: label(value) })),
            ]}
          />
        </div>
        <div className="bean-medical-date-range">
          <label>
            From
            <input
              type="date"
              value={from}
              onChange={(e) => {
                setFrom(e.target.value);
                setPage(1);
              }}
            />
          </label>
          <label>
            Through
            <input
              type="date"
              value={to}
              onChange={(e) => {
                setTo(e.target.value);
                setPage(1);
              }}
            />
          </label>
        </div>
        <p>
          Date filters use medical event dates. Undated uploads remain undated and appear
          when no date filter is set.
        </p>
      </details>
      <Loading state={list} />
      {!list.loading && !list.result?.data.length && (
        <Empty>No events match these filters.</Empty>
      )}
      {list.result?.data.map((entry) => (
        <article key={entry.id} className="bean-medical-timeline-entry">
          <span className="bean-medical-badge">{label(entry.type)}</span>
          <h3>{entry.title}</h3>
          <p>
            {entry.eventDate
              ? 'Event: ' + entry.eventDate
              : 'Medical event date not recorded'}
          </p>
          <small>Recorded/uploaded: {entry.uploadedAt.slice(0, 10)}</small>
          <p>{entry.source}</p>
          {entry.documentId && <OriginalDocument documentId={entry.documentId} />}
        </article>
      ))}
      {list.result && (
        <Pages page={page} setPage={setPage} hasMore={list.result.meta.hasMore} />
      )}
    </>
  );
}
