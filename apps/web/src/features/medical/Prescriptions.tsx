import { SearchSelect } from '../../ui/SearchPicker';
import { useState } from 'react';
import { FileText } from 'lucide-react';
import {
  type PrescriptionDetail,
  type MedicationFields,
} from '../../../../../packages/shared/src/medical';
import { data, type List } from './client';
import { useLoad, useAction } from './hooks';
import { Loading, Empty, Pages } from './MedicalStates';
import { label } from './labels';

export function Prescriptions({ onOpen }: { onOpen: (id: string) => void }) {
  const [page, setPage] = useState(1),
    list = useLoad<List<PrescriptionDetail>>(
      'prescriptions?includeDrafts=true&limit=20&page=' + page,
    );
  const [comparison, setComparison] = useState<{
      changes: {
        name: string;
        change: string;
        fields: string[];
        before: MedicationFields | null;
        after: MedicationFields;
      }[];
      notListed: string[];
      notice: string;
    } | null>(null),
    action = useAction();
  return (
    <>
      <div className="bean-medical-heading">
        <span>
          <FileText size={20} />
        </span>
        <div>
          <h2>Prescriptions</h2>
          <p>Historical documents, with your review kept intact.</p>
        </div>
      </div>
      <Loading state={list} />
      {!list.loading && !list.result?.data.length && (
        <Empty>
          Upload a prescription in Medical documents, then extract and review it here.
        </Empty>
      )}
      {list.result?.data.map((rx) => (
        <button
          key={rx.id}
          className="bean-medical-list-card"
          onClick={() => onOpen(rx.id)}
        >
          <FileText size={19} />
          <span>
            <strong>{rx.metadata.doctorName ?? 'Prescription'}</strong>
            <small>
              {rx.metadata.prescriptionDate ?? 'Prescription date not recorded'} ·{' '}
              {rx.state === 'confirmed' ? 'User confirmed' : 'Needs review'}
              <br />
              {rx.items.filter((i) => i.confirmed).length} confirmed medication(s)
            </small>
          </span>
        </button>
      ))}
      {list.result && (
        <Pages page={page} setPage={setPage} hasMore={list.result.meta.hasMore} />
      )}
      {(list.result?.data.filter((rx) => rx.state === 'confirmed').length ?? 0) >= 2 && (
        <form
          className="bean-medical-card"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            void action.run(
              async () =>
                setComparison(
                  await data(
                    'prescriptions/compare?left=' +
                      f.get('left') +
                      '&right=' +
                      f.get('right'),
                  ),
                ),
              '',
            );
          }}
        >
          <h3>Compare confirmed prescriptions</h3>
          {['left', 'right'].map((name, i) => (
            <div key={name}>
              {i === 0 ? 'Earlier prescription' : 'Other prescription'}
              <SearchSelect
                label={i === 0 ? 'Earlier prescription' : 'Other prescription'}
                name={name}
                defaultValue={
                  list.result?.data.filter((rx) => rx.state === 'confirmed')[i]?.id
                }
                options={(list.result?.data ?? [])
                  .filter((rx) => rx.state === 'confirmed')
                  .map((rx) => ({
                    value: rx.id,
                    label:
                      (rx.metadata.prescriptionDate ?? 'Undated') +
                      ' · ' +
                      (rx.metadata.doctorName ?? 'Prescription'),
                  }))}
              />
            </div>
          ))}
          <button disabled={action.busy}>Compare prescriptions</button>
          {action.feedback}
        </form>
      )}
      {comparison && (
        <div className="bean-medical-card">
          <h3>Recorded differences</h3>
          <p>{comparison.notice}</p>
          {comparison.changes.map((change, i) => (
            <div key={i}>
              <strong>{change.name}</strong>
              <p>
                {label(change.change)}
                {change.fields.length ? ' · ' + change.fields.map(label).join(', ') : ''}
              </p>
              <p>Earlier: {change.before?.originalInstructions ?? 'Not listed'}</p>
              <p>
                Other: {change.after.originalInstructions ?? 'Instructions not recorded'}
              </p>
            </div>
          ))}
          {comparison.notListed.map((name, i) => (
            <p key={i}>{name}: not listed; discontinuation is not inferred.</p>
          ))}
        </div>
      )}
    </>
  );
}
