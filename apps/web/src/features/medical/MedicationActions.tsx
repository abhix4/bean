import { useRef, useState } from 'react';
import { Check } from 'lucide-react';
import type { MedicalRecord } from '../../../../../packages/shared/src/medical';
import { data, patch, post } from './client';
import { SearchSelect } from '../../ui/SearchPicker';
import { useAction } from './hooks';
import { ScheduleDays, ScheduleTimes } from './MedicationForm';

export function MedicationActions({
  record,
  onSaved,
}: {
  record: MedicalRecord;
  onSaved: () => void;
}) {
  const action = useAction(onSaved);
  const doseKey = useRef(crypto.randomUUID());
  const scheduleKey = useRef(crypto.randomUUID());
  const [verified, setVerified] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [nextStatus, setNextStatus] = useState('');
  const med = record.data;
  const active = med.status === 'active';
  const save = async (key: { current: string }, path: string, value: unknown) => {
    await data(path, { ...post(value), headers: { 'Idempotency-Key': key.current } });
    key.current = crypto.randomUUID();
  };
  function dose(status: string, form?: HTMLFormElement) {
    const fields = form && new FormData(form);
    return action.run(async () => {
      await save(doseKey, 'medication-logs', {
        medicationId: record.id,
        status,
        occurredAt: new Date().toISOString(),
        scheduledFor: null,
        notes: fields?.get('notes') ?? '',
        sideEffects: fields?.get('sideEffects') ?? '',
      });
      form?.reset();
    }, 'Dose log saved.');
  }
  return (
    <>
      {active && (
        <div className="exact-dose-actions">
          <button disabled={action.busy} onClick={() => void dose('taken')}>
            <Check size={16} /> Mark taken
          </button>
          <button disabled={action.busy} onClick={() => void dose('skipped')}>
            Skip
          </button>
        </div>
      )}
      <details className="bean-medication-options">
        <summary>More options</summary>
        {active && (
          <>
            <details>
              <summary>Log a dose</summary>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  void dose(String(f.get('status')), e.currentTarget);
                }}
              >
                <fieldset disabled={action.busy}>
                  <span>Dose status</span>
                  <SearchSelect
                    name="status"
                    label="Dose status"
                    options={[
                      { value: 'taken', label: 'Taken' },
                      { value: 'missed', label: 'Missed' },
                      { value: 'skipped', label: 'Skipped' },
                    ]}
                  />
                  <details>
                    <summary>Notes or side effects (optional)</summary>
                    <label>
                      Notes
                      <textarea name="notes" maxLength={2000} />
                    </label>
                    <label>
                      Patient-reported side effects
                      <textarea name="sideEffects" maxLength={2000} />
                    </label>
                  </details>
                  <button>Save dose log</button>
                </fieldset>
              </form>
            </details>
            {med.asNeededInstructions || med.taperingInstructions ? (
              <p>As-needed or tapering instructions cannot have fixed dose times.</p>
            ) : (
              <details>
                <summary>Set dose times</summary>
                <p>
                  Saving replaces the current schedule. Use only the times in your
                  prescription.
                </p>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!verified) return;
                    const f = new FormData(e.currentTarget);
                    void action.run(async () => {
                      await save(scheduleKey, 'medications/' + record.id + '/schedules', {
                        times: f.getAll('times'),
                        daysOfWeek: f.getAll('days').map(Number),
                        startDate: med.startDate ?? null,
                        endDate: med.endDate ?? null,
                        verified: true,
                      });
                      setVerified(false);
                    }, 'Verified schedule saved.');
                  }}
                >
                  <fieldset
                    disabled={action.busy}
                    onChange={() => setVerified(false)}
                    onClick={(event) => {
                      if (event.target instanceof HTMLButtonElement) setVerified(false);
                    }}
                  >
                    <ScheduleTimes />
                    <ScheduleDays />
                  </fieldset>
                  <label className="bean-medical-check">
                    <input
                      type="checkbox"
                      required
                      checked={verified}
                      onChange={(e) => setVerified(e.target.checked)}
                    />
                    I verified the times against my prescribed instructions.
                  </label>
                  <button disabled={action.busy || !verified}>
                    Save verified schedule
                  </button>
                </form>
              </details>
            )}
          </>
        )}
        <details>
          <summary>Update medication status</summary>
          {!active && (
            <p>After reactivating this medicine, verify and save its dose times again.</p>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!confirmed || !nextStatus) return;
              const f = new FormData(e.currentTarget);
              void action.run(async () => {
                await data(
                  'medications/' + record.id,
                  patch({
                    revision: record.revision,
                    reason: f.get('reason'),
                    status: nextStatus,
                    confirm: true,
                  }),
                );
                setConfirmed(false);
              }, 'Medication status saved.');
            }}
          >
            <span>Confirmed status</span>
            <SearchSelect
              label="Confirmed status"
              value={nextStatus}
              disabled={action.busy}
              onChange={(status) => {
                setNextStatus(status);
                setConfirmed(false);
              }}
              options={[
                { value: '', label: 'Select status' },
                { value: 'active', label: 'Active' },
                { value: 'ended', label: 'Ended' },
                { value: 'discontinued', label: 'Explicitly discontinued' },
              ].filter(({ value }) => value !== med.status)}
            />
            <label>
              Documented reason
              <textarea
                name="reason"
                required
                maxLength={2000}
                onChange={() => setConfirmed(false)}
              />
            </label>
            <label className="bean-medical-check">
              <input
                type="checkbox"
                checked={confirmed}
                required
                onChange={(e) => setConfirmed(e.target.checked)}
              />
              I explicitly confirm this change to my records.
            </label>
            <button disabled={action.busy || !confirmed || !nextStatus}>
              Confirm status change
            </button>
          </form>
        </details>
      </details>
      {action.feedback}
    </>
  );
}
