import { SearchSelect } from '../../ui/SearchPicker';
import { useRef, useState } from 'react';
import { CalendarDays } from 'lucide-react';
import {
  type MedicalDocument,
  type MedicalRecord,
} from '../../../../../packages/shared/src/medical';
import { data, post, patch, type List } from './client';
import { useLoad, useAction } from './hooks';
import { Loading, Empty, Pages } from './MedicalStates';
import { label } from './labels';

export function Care() {
  const [kind, setKind] = useState<'test-orders' | 'appointments'>('test-orders'),
    [page, setPage] = useState(1),
    [version, setVersion] = useState(0),
    key = useRef(crypto.randomUUID());
  const list = useLoad<List<MedicalRecord>>(kind + '?limit=20&page=' + page, version),
    docs = useLoad<List<MedicalDocument>>('documents?limit=100'),
    action = useAction(() => setVersion((v) => v + 1));
  return (
    <>
      <div className="bean-medical-heading">
        <span>
          <CalendarDays size={20} />
        </span>
        <div>
          <h2>Tests & visits</h2>
          <p>Recommendations and follow-ups, as recorded.</p>
        </div>
      </div>
      <div>
        View
        <SearchSelect
          label="View"
          value={kind}
          onChange={(value) => {
            setKind(value as typeof kind);
            setPage(1);
          }}
          options={[
            { value: 'test-orders', label: 'Recommended tests' },
            { value: 'appointments', label: 'Appointments' },
          ]}
        />
      </div>
      <details className="bean-medical-card">
        <summary>
          Add {kind === 'test-orders' ? 'a recommended test' : 'an appointment'}
        </summary>
        <form
          onChange={() => {
            key.current = crypto.randomUUID();
          }}
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget,
              f = new FormData(form);
            void action.run(async () => {
              await data(kind, {
                ...post({
                  title: f.get('title'),
                  date: f.get('date') || null,
                  interval: null,
                  instructions: f.get('instructions'),
                  status: 'pending',
                  completedDocumentId: null,
                }),
                headers: { 'Idempotency-Key': key.current },
              });
              form.reset();
              key.current = crypto.randomUUID();
            }, 'Record added.');
          }}
        >
          <label>
            Title
            <input name="title" required maxLength={300} />
          </label>
          <label>
            Recorded date (optional)
            <input name="date" type="date" />
          </label>
          <label>
            Original instructions
            <textarea name="instructions" maxLength={4000} />
          </label>
          <button disabled={action.busy}>Add record</button>
        </form>
        {action.feedback}
      </details>
      <Loading state={list} />
      {!list.loading && !list.result?.data.length && (
        <Empty>
          No records yet. Confirm recommendations from a prescription or add them
          manually.
        </Empty>
      )}
      {list.result?.data.map((record) => (
        <WorkCard
          key={record.id + ':' + record.revision}
          record={record}
          path={kind}
          documents={docs.result?.data ?? []}
          onSaved={() => setVersion((v) => v + 1)}
        />
      ))}
      {list.result && (
        <Pages page={page} setPage={setPage} hasMore={list.result.meta.hasMore} />
      )}
      <details className="bean-medical-card">
        <summary>Add a consultation or treatment event</summary>
        <form
          onChange={() => {
            key.current = crypto.randomUUID();
          }}
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget,
              f = new FormData(form);
            void action.run(async () => {
              await data('treatment-events', {
                ...post({
                  title: f.get('title'),
                  date: f.get('date'),
                  notes: f.get('notes'),
                  type: f.get('type'),
                }),
                headers: { 'Idempotency-Key': key.current },
              });
              form.reset();
              key.current = crypto.randomUUID();
            }, 'Event added to your timeline.');
          }}
        >
          <div>
            Event type
            <SearchSelect
              label="Event type"
              name="type"
              onChange={() => {
                key.current = crypto.randomUUID();
              }}
              options={[
                { value: 'consultation', label: 'Consultation' },
                { value: 'treatment', label: 'Treatment' },
                { value: 'medication_change', label: 'Documented medication change' },
              ]}
            />
          </div>
          <label>
            Title
            <input name="title" required maxLength={300} />
          </label>
          <label>
            Event date
            <input name="date" type="date" required />
          </label>
          <label>
            Notes
            <textarea name="notes" maxLength={4000} />
          </label>
          <button disabled={action.busy}>Save event</button>
        </form>
      </details>
    </>
  );
}

function WorkCard({
  record,
  path,
  documents,
  onSaved,
}: {
  record: MedicalRecord;
  path: string;
  documents: MedicalDocument[];
  onSaved: () => void;
}) {
  const value = record.data,
    action = useAction(onSaved);
  return (
    <form
      className="bean-medical-card"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        void action.run(async () => {
          await data(
            path + '/' + record.id,
            patch({
              revision: record.revision,
              data: {
                title: value.title,
                date: value.date,
                interval: value.interval,
                instructions: value.instructions,
                status: f.get('status'),
                completedDocumentId: f.get('document') || null,
              },
            }),
          );
        }, 'Record updated.');
      }}
    >
      <h3>{String(value.title)}</h3>
      <p>{String(value.date ?? value.interval ?? 'Date not recorded')}</p>
      <p>{String(value.instructions)}</p>
      <span className="bean-medical-badge">{label(String(value.status))}</span>
      <details>
        <summary>Update this record</summary>
        <div>
          State
          <SearchSelect
            label="State"
            name="status"
            defaultValue={String(value.status)}
            options={[
              { value: 'pending', label: 'Pending' },
              { value: 'completed', label: 'Completed' },
              { value: 'cancelled', label: 'Cancelled' },
            ]}
          />
        </div>
        <div>
          Link a lab report (optional)
          <SearchSelect
            label="Link a lab report (optional)"
            name="document"
            defaultValue={String(value.completedDocumentId ?? '')}
            options={[
              { value: '', label: 'No linked document' },
              ...documents
                .filter((doc) => doc.documentType === 'laboratory_report')
                .map((doc) => ({ value: doc.id, label: doc.originalFilename })),
            ]}
          />
        </div>
        <button disabled={action.busy}>Save tracking state</button>
      </details>
      {action.feedback}
    </form>
  );
}
