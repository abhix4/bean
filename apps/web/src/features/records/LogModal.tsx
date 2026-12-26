import { SearchPicker, SearchSelect } from '../../ui/SearchPicker';
import { useState, useEffect } from 'react';
import { Check } from 'lucide-react';
import { BottomSheet } from '../../ui/BottomSheet';
import {
  kinds,
  type Kind,
  type HealthRecord,
  labUnits,
  knownMarker,
  validLabUnit,
} from '../../../../../packages/shared/src';
import {
  labResultSuggestions,
  labSpecimenOptions,
} from '../../../../../packages/shared/src/lab-result-catalog';
import { labels } from './labels';
import { LabTestCatalog } from './LabTestCatalog';

export function LogModal({
  kind,
  onKindChange,
  record,
  close,
  save,
}: {
  kind: Exclude<Kind, 'logs'>;
  onKindChange: (kind: Kind) => void;
  record: HealthRecord | null;
  close: () => void;
  save: (data: unknown, key: string) => Promise<void>;
}) {
  const [requestKey] = useState(() => crypto.randomUUID());
  const [saving, setSaving] = useState(false),
    [error, setError] = useState('');
  const [selectedMarker, setSelectedMarker] = useState(record?.marker || 'Creatinine');
  useEffect(() => {
    setError('');
  }, [kind]);
  const known = knownMarker(selectedMarker);
  const suggestions = labResultSuggestions(selectedMarker);
  const catalogUnits = suggestions.units.filter((unit) =>
    validLabUnit(selectedMarker, unit),
  );
  const unitOptions = catalogUnits.length ? catalogUnits : known ? labUnits[known] : [];
  const markerKey = selectedMarker.trim().toLowerCase();
  const editingOriginalMarker = record?.marker?.trim().toLowerCase() === markerKey;
  const localDate = (s: string) => {
    const d = new Date(s);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);
  };
  return (
    <BottomSheet
      title={record ? 'Edit entry' : 'Log'}
      label={`${record ? 'Edit' : 'Log'} ${labels[kind]}`}
      onClose={close}
    >
      {(requestClose) => (
        <>
          {!record && (
            <div
              className="stitch-filter-pills stitch-log-kinds"
              role="group"
              aria-label="Entry type"
            >
              {kinds.map((value) => (
                <button
                  key={value}
                  disabled={saving}
                  aria-label={labels[value]}
                  aria-pressed={kind === value}
                  onClick={() => onKindChange(value)}
                >
                  {value === 'fluids'
                    ? 'Fluids'
                    : value === 'blood-pressure'
                      ? 'BP'
                      : value === 'logs'
                        ? 'Logs'
                        : value === 'labs'
                          ? 'Lab'
                          : 'Urination'}
                </button>
              ))}
            </div>
          )}
          <form
            className="measurement-form"
            onSubmit={async (e) => {
              e.preventDefault();
              const form = new FormData(e.currentTarget);
              const measuredAt = new Date(String(form.get('measuredAt'))).toISOString();
              let data: unknown;
              const num = (n: string) => Number(form.get(n));
              if (kind === 'fluids')
                data = {
                  measuredAt,
                  amountMl: num('amountMl'),
                  fluidType: form.get('fluidType'),
                };
              if (kind === 'urine')
                data = {
                  measuredAt,
                  volumeMl: form.get('volumeMl') ? num('volumeMl') : null,
                  notes: form.get('notes'),
                };
              if (kind === 'blood-pressure')
                data = {
                  measuredAt,
                  systolic: num('systolic'),
                  diastolic: num('diastolic'),
                };
              if (kind === 'labs')
                data = {
                  measuredAt,
                  marker: form.get('marker'),
                  value: num('value'),
                  unit: form.get('unit'),
                  specimenType: String(form.get('specimenType') ?? '').trim() || null,
                  notes: form.get('notes'),
                };
              setSaving(true);
              try {
                await save(data, requestKey);
                requestClose();
              } catch (err) {
                setError((err as Error).message);
              } finally {
                setSaving(false);
              }
            }}
          >
            {kind === 'fluids' && (
              <>
                <label>
                  Amount (ml)
                  <input
                    name="amountMl"
                    type="number"
                    min="1"
                    required
                    defaultValue={record?.amountMl || 250}
                  />
                </label>
                <div className="stitch-amount-presets" aria-label="Amount presets">
                  {[150, 250, 350].map((amount) => (
                    <button
                      key={amount}
                      type="button"
                      onClick={(event) => {
                        const input = event.currentTarget.form?.elements.namedItem(
                          'amountMl',
                        ) as HTMLInputElement | null;
                        if (input) {
                          input.value = String(amount);
                          input.focus();
                        }
                      }}
                    >
                      {amount} <span>ml</span>
                    </button>
                  ))}
                </div>
                <div className="picker-field">
                  Fluid type
                  <SearchSelect
                    label="Fluid type"
                    name="fluidType"
                    defaultValue={record?.fluidType || 'Water'}
                    options={['Water', 'Tea', 'Coffee', 'Milk', 'Juice', 'Other']}
                  />
                </div>
              </>
            )}
            {kind === 'urine' && (
              <label>
                Volume (ml) · optional
                <input
                  name="volumeMl"
                  type="number"
                  min="0"
                  placeholder="Leave blank if not measured"
                  defaultValue={record?.volumeMl ?? ''}
                />
              </label>
            )}
            {kind === 'blood-pressure' && (
              <div className="grid grid-cols-2 gap-3">
                <label>
                  Systolic (mmHg)
                  <input
                    name="systolic"
                    type="number"
                    min="1"
                    required
                    placeholder="120"
                    defaultValue={record?.systolic}
                  />
                </label>
                <label>
                  Diastolic (mmHg)
                  <input
                    name="diastolic"
                    type="number"
                    min="1"
                    required
                    placeholder="80"
                    defaultValue={record?.diastolic}
                  />
                </label>
              </div>
            )}
            {kind === 'labs' && (
              <>
                <label>
                  Lab marker
                  <input
                    name="marker"
                    value={selectedMarker}
                    onChange={(e) => setSelectedMarker(e.target.value)}
                    required
                    maxLength={120}
                  />
                </label>
                <LabTestCatalog value={selectedMarker} onSelect={setSelectedMarker} />
                <div className="grid grid-cols-2 gap-3">
                  <label>
                    Value
                    <input
                      name="value"
                      type="number"
                      step="any"
                      min="0"
                      required
                      defaultValue={record?.value}
                    />
                  </label>
                  <LabResultField
                    key={'unit-' + markerKey}
                    name="unit"
                    label="Original unit"
                    options={unitOptions}
                    initialValue={
                      editingOriginalMarker
                        ? (record?.unit ?? '')
                        : catalogUnits.length === 1
                          ? catalogUnits[0]
                          : ''
                    }
                    placeholder={
                      unitOptions.length > 1 ? 'Choose the unit' : 'No unit (leave blank)'
                    }
                    maxLength={40}
                  />
                </div>
                <LabResultField
                  key={'specimen-' + markerKey}
                  name="specimenType"
                  label="Specimen or source"
                  options={suggestions.specimens}
                  fallbackOptions={labSpecimenOptions}
                  initialValue={
                    editingOriginalMarker
                      ? (record?.specimenType ?? '')
                      : suggestions.specimens.length === 1
                        ? suggestions.specimens[0]
                        : ''
                  }
                  placeholder={
                    suggestions.specimens.length > 1
                      ? 'Choose the specimen'
                      : 'As listed on your report'
                  }
                  maxLength={100}
                  optional
                />
              </>
            )}
            <details className="exact-log-timestamp">
              <summary>
                <span>
                  {new Date(
                    record?.measuredAt || new Date().toISOString(),
                  ).toLocaleString(undefined, {
                    month: 'short',
                    day: 'numeric',
                    hour: 'numeric',
                    minute: '2-digit',
                  })}
                </span>
                <span>Change</span>
              </summary>{' '}
              <label>
                Date & time
                <input
                  type="datetime-local"
                  name="measuredAt"
                  required
                  defaultValue={localDate(record?.measuredAt || new Date().toISOString())}
                />
              </label>
            </details>
            {(kind === 'urine' || kind === 'labs') && (
              <label>
                Notes · optional
                <textarea name="notes" defaultValue={record?.notes} />
              </label>
            )}
            {error && (
              <p role="alert" className="app-error">
                {error}
              </p>
            )}
            <button
              className="flex w-full items-center justify-center gap-2 text-white"
              disabled={saving}
            >
              {saving ? 'Saving…' : record ? 'Save changes' : 'Save entry'}
              <Check size={17} />
            </button>
          </form>
        </>
      )}
    </BottomSheet>
  );
}

function LabResultField({
  name,
  label,
  options,
  fallbackOptions = [],
  initialValue,
  placeholder,
  maxLength,
  optional,
}: {
  name: string;
  label: string;
  options: readonly string[];
  fallbackOptions?: readonly string[];
  initialValue: string;
  placeholder: string;
  maxLength: number;
  optional?: boolean;
}) {
  const [value, setValue] = useState(initialValue);
  return (
    <div className="min-w-0">
      <label className="block">
        {label}
        {optional && ' · optional'}
        <input
          name={name}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder={placeholder}
          maxLength={maxLength}
        />
      </label>
      {(options.length || fallbackOptions.length) > 0 && (
        <SearchPicker
          trigger={name === 'unit' ? 'Choose unit' : 'Choose specimen'}
          value={value}
          onSelect={setValue}
          options={(options.length ? options : fallbackOptions).map((option) => ({
            value: option,
            label: option,
          }))}
        />
      )}
    </div>
  );
}
