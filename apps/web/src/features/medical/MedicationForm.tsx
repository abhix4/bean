import { SearchSelect } from '../../ui/SearchPicker';
import { useRef, useState } from 'react';
import {
  medicationFieldsSchema,
  type MedicalRecord,
  type MedicationFields,
} from '../../../../../packages/shared/src/medical';
import { data, post, patch } from './client';
import { BottomSheet } from '../../ui/BottomSheet';
import { label } from './labels';

export const names: Record<string, string> = {
  documentedAction: 'Explicitly documented action',
  originalMedicationName: 'Medication name',
  brandName: 'Brand name',
  genericName: 'Generic name (only if stated)',
  strength: 'Strength',
  strengthUnit: 'Strength unit',
  dosageAmount: 'Dosage amount',
  dosageUnit: 'Dosage unit',
  route: 'Route',
  frequency: 'Frequency as written',
  timing: 'Timing',
  foodInstructions: 'Food instructions',
  duration: 'Prescribed duration',
  startDate: 'Start date',
  endDate: 'End date',
  asNeededInstructions: 'As-needed instructions',
  taperingInstructions: 'Tapering instructions',
  originalInstructions: 'Original instructions',
};

export const medicationKeys = Object.keys(names) as (keyof MedicationFields)[];

export function ScheduleDays({ value = [0, 1, 2, 3, 4, 5, 6] }: { value?: number[] }) {
  return (
    <div className="bean-schedule-days">
      <span>Repeat on</span>
      <div>
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day, index) => (
          <label key={day}>
            <input
              type="checkbox"
              name="days"
              value={index}
              defaultChecked={value.includes(index)}
            />
            {day}
          </label>
        ))}
      </div>
    </div>
  );
}

export function ScheduleTimes({ value = [] }: { value?: string[] }) {
  const [times, setTimes] = useState(value.length ? value : ['']);
  return (
    <div className="bean-schedule-times">
      {times.map((time, index) => (
        <div key={index}>
          <label>
            Dose time
            <input
              type="time"
              name="times"
              required
              value={time}
              onChange={(e) =>
                setTimes((current) =>
                  current.map((old, i) => (i === index ? e.target.value : old)),
                )
              }
            />
          </label>
          {times.length > 1 && (
            <button
              type="button"
              aria-label={'Remove dose time ' + (index + 1)}
              onClick={() => setTimes((current) => current.filter((_, i) => i !== index))}
            >
              Remove
            </button>
          )}
        </div>
      ))}
      <button
        type="button"
        disabled={times.length >= 12}
        onClick={() => setTimes((current) => [...current, ''])}
      >
        Add another time
      </button>
    </div>
  );
}

export function MedicineSheet({
  record,
  blank,
  onClose,
  onSaved,
}: {
  record?: MedicalRecord | null;
  blank: MedicationFields;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    key = useRef(crypto.randomUUID());
  const markChanged = () => {
    if (!record) key.current = crypto.randomUUID();
  };
  return (
    <BottomSheet
      title={record ? 'Edit medicine' : 'Add a medicine'}
      subtitle={
        record
          ? 'After editing this medicine, verify and save its dose times again in More options.'
          : 'Enter the details from your prescription.'
      }
      onClose={onClose}
    >
      {(requestClose) => (
        <form
          onChange={markChanged}
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            setBusy(true);
            setError('');
            void (async () => {
              try {
                if (record) {
                  await data('medications/' + record.id, {
                    ...patch({
                      revision: record.revision,
                      medication: readMedication(
                        f,
                        medicationFieldsSchema.parse(
                          Object.fromEntries(
                            [...medicationKeys, 'sourcePage', 'sourceExcerpt'].map(
                              (key) => [key, record.data[key] ?? null],
                            ),
                          ),
                        ),
                      ),
                      reason: 'Medication details edited',
                      confirm: true,
                    }),
                  });
                } else {
                  await data('medications', {
                    ...post({
                      ...readMedication(f, blank),
                      status: f.get('recordStatus'),
                    }),
                    headers: { 'Idempotency-Key': key.current },
                  });
                }
                onSaved();
                requestClose();
              } catch (e) {
                setError((e as Error).message);
              } finally {
                setBusy(false);
              }
            })();
          }}
        >
          <fieldset disabled={busy}>
            <MedicationFieldsForm
              value={record ? (record.data as MedicationFields) : blank}
              onChange={markChanged}
            />
            {!record && (
              <div>
                Record status
                <SearchSelect
                  label="Record status"
                  name="recordStatus"
                  onChange={markChanged}
                  options={['active', 'ended', 'discontinued'].map((value) => ({
                    value,
                    label:
                      value === 'discontinued' ? 'Explicitly discontinued' : label(value),
                  }))}
                />
              </div>
            )}
            {error && (
              <p role="alert" className="bean-medical-error">
                {error}
              </p>
            )}
            <button className="bean-medical-primary" type="submit">
              {busy ? 'Saving…' : record ? 'Save changes' : 'Add medication'}
            </button>
          </fieldset>
        </form>
      )}
    </BottomSheet>
  );
}

export function MedicationFieldsForm({
  value,
  onChange,
}: {
  value: MedicationFields;
  onChange: () => void;
}) {
  const field = (key: keyof MedicationFields) =>
    key === 'documentedAction' ? (
      <div key={key}>
        {names[key]}
        <SearchSelect
          label="Explicitly documented action"
          name={key}
          defaultValue={value.documentedAction ?? ''}
          onChange={onChange}
          options={[
            { value: '', label: 'Not stated' },
            ...['start', 'continue', 'change', 'stop'].map((value) => ({
              value,
              label: label(value),
            })),
          ]}
        />
      </div>
    ) : (
      <label key={key}>
        {names[key]}
        {[
          'originalInstructions',
          'taperingInstructions',
          'asNeededInstructions',
        ].includes(key) ? (
          <textarea name={key} defaultValue={String(value[key] ?? '')} maxLength={2000} />
        ) : (
          <input
            name={key}
            type={key === 'startDate' || key === 'endDate' ? 'date' : 'text'}
            maxLength={2000}
            defaultValue={String(value[key] ?? '')}
          />
        )}
      </label>
    );
  const common: (keyof MedicationFields)[] = [
    'originalMedicationName',
    'originalInstructions',
  ];
  const dose: (keyof MedicationFields)[] = [
    'strength',
    'strengthUnit',
    'dosageAmount',
    'dosageUnit',
    'frequency',
  ];
  return (
    <div className="bean-medical-fields">
      {common.map(field)}
      <details>
        <summary>Dose details</summary>
        {dose.map(field)}
      </details>
      <details>
        <summary>More medication details</summary>
        {medicationKeys
          .filter((key) => !common.includes(key) && !dose.includes(key))
          .map(field)}
      </details>
    </div>
  );
}

export function readMedication(
  form: FormData,
  original: MedicationFields,
): MedicationFields {
  return medicationFieldsSchema.parse({
    ...original,
    ...Object.fromEntries(
      medicationKeys.map((key) => [key, String(form.get(key) ?? '').trim() || null]),
    ),
  });
}
