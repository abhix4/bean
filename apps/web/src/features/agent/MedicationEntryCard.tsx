import { useEffect, useState } from 'react';
import { Check, Pill } from 'lucide-react';
import type { MedicationDraft } from '../../../../../packages/shared/src/medication-entry';
import type { MedicalRecord } from '../../../../../packages/shared/src/medical';
import { data, post } from '../medical/client';
export function MedicationEntryCard({ draft }: { draft: MedicationDraft }) {
  const [name, setName] = useState(draft.medication.originalMedicationName),
    [strength, setStrength] = useState(draft.medication.strength ?? ''),
    [strengthUnit, setStrengthUnit] = useState(draft.medication.strengthUnit ?? ''),
    [amount, setAmount] = useState(draft.medication.dosageAmount ?? ''),
    [unit, setUnit] = useState(draft.medication.dosageUnit ?? ''),
    [times, setTimes] = useState(draft.times),
    [withSchedule, setWithSchedule] = useState(draft.daily && draft.times.length > 0),
    [verified, setVerified] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [checking, setChecking] = useState(true),
    [saved, setSaved] = useState<{
      medication: MedicalRecord;
      schedule: MedicalRecord | null;
      alreadySaved: boolean;
    } | null>(null);
  useEffect(() => {
    let alive = true;
    data<typeof saved>('medication-entries/' + encodeURIComponent(draft.draftId))
      .then((entry) => {
        if (alive && entry) setSaved(entry);
      })
      .catch(() => {
        if (alive)
          setError(
            'Could not check whether this card was already saved. Saving again will safely check for a duplicate.',
          );
      })
      .finally(() => {
        if (alive) setChecking(false);
      });
    return () => {
      alive = false;
    };
  }, [draft.draftId]);
  if (saved)
    return (
      <div className="bean-chat-medicine" data-testid="medication-entry-card">
        <div className="bean-chat-medicine-title">
          <Check size={17} />
          <strong>Medicine saved</strong>
        </div>
        <p>
          {String(saved.medication.data.originalMedicationName)}{' '}
          {[saved.medication.data.strength, saved.medication.data.strengthUnit]
            .filter(Boolean)
            .join(' ')}
        </p>
        <small>
          {saved.schedule
            ? 'Saved daily time: ' +
              (saved.schedule.data.times as string[]).join(', ') +
              ' · ' +
              String(saved.schedule.data.timezone)
            : 'Saved without dose times.'}{' '}
          Find it in Records → Medications.
        </small>
      </div>
    );
  return (
    <div className="bean-chat-medicine" data-testid="medication-entry-card">
      <div className="bean-chat-medicine-title">
        <Pill size={18} />
        <strong>Review your medicine</strong>
      </div>
      <p>Nothing is saved until you confirm.</p>
      <form
        onChange={() => setVerified(false)}
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy || checking || !verified) return;
          setBusy(true);
          setError('');
          try {
            const medication = {
              ...draft.medication,
              originalMedicationName: name.trim(),
              strength: strength.trim() || null,
              strengthUnit: strengthUnit.trim() || null,
              dosageAmount: amount.trim() || null,
              dosageUnit: unit.trim() || null,
            };
            const result = await data<{
              medication: MedicalRecord;
              schedule: MedicalRecord | null;
              alreadySaved: boolean;
            }>('medication-entries', {
              ...post({
                medication,
                schedule: withSchedule
                  ? {
                      times,
                      daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
                      startDate: medication.startDate,
                      endDate: medication.endDate,
                      verified: true,
                    }
                  : null,
                timezone: draft.timezone,
                confirm: true,
              }),
              headers: { 'Idempotency-Key': draft.draftId },
            });
            setSaved(result);
          } catch (error) {
            setError((error as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <fieldset disabled={busy}>
          <p>
            <strong>{name}</strong> {[strength, strengthUnit].filter(Boolean).join(' ')}
          </p>
          <details>
            <summary>Edit medicine details</summary>
            <label>
              Medicine name
              <input
                value={name}
                required
                maxLength={200}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <div className="bean-chat-medicine-row">
              <label>
                Strength
                <input
                  value={strength}
                  maxLength={2000}
                  onChange={(e) => setStrength(e.target.value)}
                />
              </label>
              <label>
                Strength unit
                <input
                  value={strengthUnit}
                  maxLength={2000}
                  onChange={(e) => setStrengthUnit(e.target.value)}
                />
              </label>
            </div>
          </details>
          {draft.daily && draft.times.length > 0 && (
            <label className="bean-chat-medicine-check">
              <input
                type="checkbox"
                checked={withSchedule}
                onChange={(e) => setWithSchedule(e.target.checked)}
              />
              Add a daily dose time
            </label>
          )}
          {withSchedule && (
            <>
              {(!draft.medication.dosageAmount || !draft.medication.dosageUnit) && (
                <p className="bean-chat-medicine-hint">
                  How much do you take each time? The medicine’s strength does not tell us
                  the amount per dose.
                </p>
              )}
              <div className="bean-chat-medicine-row">
                <label>
                  Amount per dose
                  <input
                    value={amount}
                    required
                    maxLength={2000}
                    placeholder="As prescribed"
                    onChange={(e) => setAmount(e.target.value)}
                  />
                </label>
                <label>
                  Dose unit
                  <input
                    value={unit}
                    required
                    maxLength={2000}
                    placeholder="e.g. tablet"
                    onChange={(e) => setUnit(e.target.value)}
                  />
                </label>
              </div>
              {times.map((time, index) => (
                <label key={index}>
                  Daily dose time
                  <input
                    type="time"
                    required
                    value={time}
                    onChange={(e) =>
                      setTimes((current) =>
                        current.map((old, i) => (i === index ? e.target.value : old)),
                      )
                    }
                  />
                </label>
              ))}
              <small>Time zone: {draft.timezone}</small>
            </>
          )}
          {!draft.daily && (
            <small>
              Complex or unclear timing stays in your original instructions. You can
              review dose times in Records.
            </small>
          )}
          <details>
            <summary>Your original request</summary>
            <p>{draft.sourceText}</p>
          </details>
          <label className="bean-chat-medicine-check">
            <input
              type="checkbox"
              checked={verified}
              onChange={(e) => {
                e.stopPropagation();
                setVerified(e.target.checked);
              }}
            />
            I checked these details against my medication instructions.
          </label>
          <button type="submit" disabled={busy || checking || !verified}>
            {checking
              ? 'Checking…'
              : busy
                ? 'Saving…'
                : withSchedule
                  ? 'Save medicine and time'
                  : 'Save medicine'}
          </button>
        </fieldset>
        {error && <p role="alert">{error}</p>}
      </form>
    </div>
  );
}
