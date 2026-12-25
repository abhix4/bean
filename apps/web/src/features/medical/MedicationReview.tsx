import { useState } from 'react';
import { Check } from 'lucide-react';
import {
  type PrescriptionDetail,
  type PrescriptionItem,
} from '../../../../../packages/shared/src/medical';
import { data, patch } from './client';
import { useAction } from './hooks';
import {
  readMedication,
  MedicationFieldsForm,
  ScheduleTimes,
  ScheduleDays,
  medicationKeys,
  names,
} from './MedicationForm';

export function MedicationReview({
  rx,
  item,
  onSaved,
  onEditing,
}: {
  rx: PrescriptionDetail;
  item: PrescriptionItem;
  onSaved: () => void;
  onEditing: () => void;
}) {
  const action = useAction(onSaved),
    [schedule, setSchedule] = useState(!!item.schedule),
    [dirty, setDirty] = useState(false);
  const review: typeof action.run = (fn, message) => {
    onEditing();
    return action.run(fn, message);
  };
  const complex = !!(
    item.original.taperingInstructions || item.original.asNeededInstructions
  );
  return (
    <>
      <h3>{item.effective.originalMedicationName ?? 'Unreadable medication'}</h3>
      <span className="bean-medical-badge">
        {item.confirmed
          ? 'Imported'
          : rx.state === 'confirmed'
            ? 'Not imported'
            : item.reviewStatus === 'accepted'
              ? 'Ready to add'
              : item.reviewStatus === 'rejected'
                ? 'Left out'
                : 'Check this medicine'}
      </span>
      <div className="bean-review-dose">
        <strong>
          {[item.effective.strength, item.effective.strengthUnit]
            .filter(Boolean)
            .join(' ') || 'Strength not stated'}
        </strong>
        <span>
          {[
            item.effective.dosageAmount,
            item.effective.dosageUnit,
            item.effective.frequency,
          ]
            .filter(Boolean)
            .join(' · ') || 'Dose details need checking'}
        </span>
      </div>
      <p>{item.effective.originalInstructions ?? 'Instructions not recorded.'}</p>
      {item.warnings
        .filter((w) => w.blocking)
        .map((w) => (
          <p className="bean-medical-error" key={w.code}>
            {w.message}
          </p>
        ))}
      <details className="bean-review-evidence">
        <summary>
          {item.warnings.length
            ? `${item.warnings.length} details to check`
            : 'Source details'}
        </summary>
        <blockquote>
          Page {item.original.sourcePage ?? '?'}:{' '}
          {item.original.sourceExcerpt ?? 'Source excerpt unavailable'}
        </blockquote>
        {item.warnings
          .filter((w) => !w.blocking)
          .map((w) => (
            <p key={w.code}>{w.message}</p>
          ))}
      </details>
      <details className="bean-review-edit">
        <summary>Edit details</summary>
        <form
          onChange={() => {
            setDirty(true);
            onEditing();
          }}
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget),
              decision = (e.nativeEvent as SubmitEvent)
                .submitter as HTMLButtonElement | null;
            void review(async () => {
              const fields = readMedication(f, item.effective);
              await data(
                'prescriptions/' + rx.id + '/items/' + item.id,
                patch({
                  revision: item.revision,
                  reviewStatus: decision?.value ?? 'pending',
                  corrections: fields,
                  schedule: schedule
                    ? {
                        times: f.getAll('times').map(String).filter(Boolean),
                        daysOfWeek: f.getAll('days').map((value) => Number(value)),
                        startDate: fields.startDate,
                        endDate: fields.endDate,
                        verified: true,
                      }
                    : null,
                }),
              );
            }, 'Medication review saved.');
          }}
        >
          <fieldset disabled={action.busy || rx.state !== 'draft'}>
            <MedicationFieldsForm
              value={item.effective}
              onChange={() => {
                setDirty(true);
                onEditing();
              }}
            />
            <details>
              <summary>Set dose times (optional)</summary>
              <label className="bean-medical-check">
                <input
                  type="checkbox"
                  checked={schedule}
                  disabled={complex}
                  onChange={(e) => setSchedule(e.target.checked)}
                />
                I verified a fixed schedule against the prescription
              </label>
              {complex && (
                <p>
                  As-needed or tapering instructions remain text; no active schedule is
                  generated.
                </p>
              )}
              {schedule && (
                <>
                  <ScheduleTimes value={item.schedule?.times} />
                  <ScheduleDays value={item.schedule?.daysOfWeek} />
                </>
              )}
            </details>
            <div className="bean-medical-actions">
              <button name="decision" value="pending">
                Save draft
              </button>
              <button name="decision" value="accepted">
                <Check size={14} />
                Looks right
              </button>
              <button name="decision" value="rejected">
                Leave out
              </button>
            </div>
          </fieldset>
        </form>
        <details>
          <summary>Original extracted fields</summary>
          <dl>
            {medicationKeys.map((key) => (
              <div key={key}>
                <dt>{names[key]}</dt>
                <dd>{String(item.original[key] ?? 'Not printed')}</dd>
              </div>
            ))}
          </dl>
        </details>
      </details>
      {rx.state === 'draft' && (
        <div className="bean-medical-actions">
          <button
            className="bean-medical-primary"
            disabled={
              action.busy ||
              dirty ||
              item.reviewStatus === 'accepted' ||
              item.warnings.some((warning) => warning.blocking)
            }
            onClick={() =>
              void review(async () => {
                await data(
                  'prescriptions/' + rx.id + '/items/' + item.id,
                  patch({ revision: item.revision, reviewStatus: 'accepted' }),
                );
              }, 'Ready to add when you save.')
            }
          >
            <Check size={14} />
            {item.reviewStatus === 'accepted' ? 'Approved' : 'Looks right'}
          </button>
          <button
            disabled={action.busy}
            onClick={() =>
              void review(async () => {
                await data(
                  'prescriptions/' + rx.id + '/items/' + item.id,
                  patch({ revision: item.revision, reviewStatus: 'rejected' }),
                );
              }, 'This medicine will be left out.')
            }
          >
            Leave out
          </button>
        </div>
      )}
      {action.feedback}
    </>
  );
}
