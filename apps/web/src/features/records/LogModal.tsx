import { SearchPicker, SearchSelect } from '../../ui/SearchPicker';
import { useState, useEffect, useRef } from 'react';
import { Check, X } from 'lucide-react';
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
  kind: Kind;
  onKindChange: (kind: Kind) => void;
  record: HealthRecord | null;
  close: () => void;
  save: (data: unknown, key: string) => Promise<void>;
}) {
  const [requestKey] = useState(() => crypto.randomUUID());
  const [saving, setSaving] = useState(false),
    [error, setError] = useState('');
  const [closing, setClosing] = useState(false);
  const closingRef = useRef(false);
  const closeTimer = useRef<number | null>(null);
  const [selectedMarker, setSelectedMarker] = useState(record?.marker || 'Creatinine');
  useEffect(() => {
    setError('');
  }, [kind]);
  useEffect(
    () => () => {
      if (closeTimer.current !== null) window.clearTimeout(closeTimer.current);
    },
    [],
  );
  const requestClose = () => {
    if (closingRef.current) return;
    closingRef.current = true;
    setClosing(true);
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    closeTimer.current = window.setTimeout(close, reduced ? 0 : 240);
  };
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
    <div
      className={`
  kidney-log-overlay fixed [inset:0] left-[50%] [transform:translateX(-50%)] w-[min(430px,_100%)]
  bg-[#263d3055] backdrop-blur-[3px] z-[50] flex items-end
  ${closing ? 'is-closing' : ''}
`}
      onClick={requestClose}
    >
      <section
        className="exact-log-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={`${record ? 'Edit' : 'Log'} ${kind === 'logs' ? 'health event' : labels[kind]}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-[35px] h-[4px] bg-[#d7ddce] rounded-[3px] [margin:auto]" />
        <div
          data-ui="section-heading"
          className={`
  flex items-center justify-between [margin:26px_0_14px] gap-[10px]
  [&_h2]:font-[family-name:var(--font-ui)] [&_h2]:text-[length:var(--type-label)] [&_h2]:font-[700]
  [&_h2]:tracking-[-0.3px] [&_>_span]:text-[length:var(--type-label)] [&_>_span]:text-[#96a08f]
`}
        >
          <h2>{record ? 'Edit entry' : 'Log'}</h2>
          <button
            className={`
  cursor-pointer touch-manipulation outline-offset-4 disabled:opacity-[0.45]
  disabled:cursor-wait [padding:6px] text-[#8b9981]
`}
            onClick={requestClose}
            aria-label="Close"
          >
            <X size={21} />
          </button>
        </div>
        <p className="text-[#9aa38f] text-[length:var(--type-label)]">
          What would you like to note?
        </p>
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
                      ? 'Symptoms'
                      : value === 'labs'
                        ? 'Lab'
                        : 'Urination'}
              </button>
            ))}
          </div>
        )}
        <form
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
            if (kind === 'logs') {
              const intensity = String(form.get('intensity') ?? '');
              data = {
                measuredAt,
                description: form.get('description'),
                intensity: intensity ? Number(intensity) : null,
                location: String(form.get('location') ?? '').trim() || null,
                duration: String(form.get('duration') ?? '').trim() || null,
                notes: form.get('notes'),
              };
            }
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
                  className={`
  block w-full min-w-0 rounded-[9px] border border-[#dfe5d8] bg-white p-[12px]
  text-[#485640] mt-[8px] outline-offset-4
`}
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
              <div>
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
              Volume (ml){' '}
              <span className="text-[#9aa38f] text-[length:var(--type-label)]">
                · optional
              </span>
              <input
                className={`
  block w-full min-w-0 rounded-[9px] border border-[#dfe5d8] bg-white p-[12px]
  text-[#485640] mt-[8px] outline-offset-4
`}
                name="volumeMl"
                type="number"
                min="0"

                placeholder="Leave blank if not measured"
                defaultValue={record?.volumeMl ?? ''}
              />
            </label>
          )}
          {kind === 'blood-pressure' && (
            <div className="flex gap-[12px] [&_>_label]:w-[50%]">
              <label>
                Systolic (mmHg)
                <input
                  className={`
  block w-full min-w-0 rounded-[9px] border border-[#dfe5d8] bg-white p-[12px]
  text-[#485640] mt-[8px] outline-offset-4
`}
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
                  className={`
  block w-full min-w-0 rounded-[9px] border border-[#dfe5d8] bg-white p-[12px]
  text-[#485640] mt-[8px] outline-offset-4
`}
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
                  className="block w-full min-w-0 rounded-[9px] border border-[#dfe5d8] bg-white p-[12px] text-[#485640] mt-[8px]"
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
                    className={`
  block w-full min-w-0 rounded-[9px] border border-[#dfe5d8] bg-white p-[12px]
  text-[#485640] mt-[8px] outline-offset-4
`}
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
          {kind === 'logs' && (
            <>
              <label>
                What would you like to log?
                <input
                  className="block w-full min-w-0 rounded-[9px] border border-[#dfe5d8] bg-white p-[12px] text-[#485640] mt-[8px]"
                  name="description"
                  required
                  maxLength={200}
                  defaultValue={record?.description}
                  placeholder="For example, palpitations or dehydration"
                />
              </label>
              <div>
                Intensity · optional, 1–10
                <SearchSelect
                  label="Intensity"
                  name="intensity"
                  defaultValue={String(record?.intensity ?? '')}
                  options={[
                    { value: '', label: 'Not rated' },
                    ...Array.from({ length: 10 }, (_, index) => String(index + 1)),
                  ]}
                />
              </div>
              <label>
                Location · optional
                <input
                  className="block w-full min-w-0 rounded-[9px] border border-[#dfe5d8] bg-white p-[12px] text-[#485640] mt-[8px]"
                  name="location"
                  maxLength={160}
                  defaultValue={record?.location ?? ''}
                  placeholder="Where did you notice it?"
                />
              </label>
              <label>
                Duration · optional
                <input
                  className="block w-full min-w-0 rounded-[9px] border border-[#dfe5d8] bg-white p-[12px] text-[#485640] mt-[8px]"
                  name="duration"
                  maxLength={120}
                  defaultValue={record?.duration ?? ''}
                  placeholder="For example, about 30 minutes"
                />
              </label>
            </>
          )}
          <details className="exact-log-timestamp">
            <summary>
              <span>
                {new Date(record?.measuredAt || new Date().toISOString()).toLocaleString(
                  undefined,
                  { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' },
                )}
              </span>
              <span>Change</span>
            </summary>{' '}
            <label>
              {kind === 'logs' ? 'When did it happen?' : 'Date & time'}
              <input
                className={`
  block w-full min-w-0 rounded-[9px] border border-[#dfe5d8] bg-white p-[12px]
  text-[#485640] mt-[8px] outline-offset-4
`}
                type="datetime-local"
                name="measuredAt"
                required
                defaultValue={localDate(record?.measuredAt || new Date().toISOString())}
              />
            </label>
          </details>
          {(kind === 'urine' || kind === 'labs' || kind === 'logs') && (
            <label>
              {kind === 'logs' ? 'Additional notes' : 'Notes'}{' '}
              <span className="text-[#9aa38f] text-[length:var(--type-label)]">
                · optional
              </span>
              <textarea
                className={`
  block w-full min-w-0 rounded-[9px] border border-[#dfe5d8] bg-white p-[12px]
  text-[#485640] mt-[8px] outline-offset-4 min-h-[75px] resize-y
`}
                name="notes"
                defaultValue={record?.notes}
              />
            </label>
          )}
          {error && (
            <p
              className={`
  [padding:14px] bg-[#f9eae3] text-[#a26e55] text-[length:var(--type-label)] rounded-[10px]
  [margin:15px_0] leading-[1.6] [&_button]:block
  [&_button]:[text-decoration:underline] [&_button]:mt-[8px]
`}
            >
              {error}
            </p>
          )}
          <button
            className={`
  cursor-pointer touch-manipulation outline-offset-4 disabled:opacity-[0.45]
  disabled:cursor-wait flex items-center justify-center gap-[10px] bg-[#627f58]
  text-white w-full rounded-[10px] [padding:14px] text-[length:var(--type-label)]
`}
            disabled={saving}
          >
            {saving ? 'Saving…' : record ? 'Save changes' : 'Save entry'}
            <Check size={17} />
          </button>
        </form>
      </section>
    </div>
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
        {optional && <span className="text-[#697364]"> · optional</span>}
        <input
          className="mt-2 block w-full min-w-0 rounded-lg border p-3"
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
