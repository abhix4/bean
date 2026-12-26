import type { HealthRecord } from '../../../../../packages/shared/src';
import { SearchSelect } from '../../ui/SearchPicker';

function localDateTime(measuredAt: string) {
  const date = new Date(measuredAt);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
}

export function GeneralLogFields({
  record,
  measuredAt,
}: {
  record: HealthRecord | null;
  measuredAt: string;
}) {
  return (
    <>
      <label>
        What would you like to log?
        <input
          name="description"
          required
          maxLength={200}
          defaultValue={record?.description}
          placeholder="For example, a headache this morning"
        />
      </label>
      <div className="picker-field">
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
          name="location"
          maxLength={160}
          defaultValue={record?.location ?? ''}
          placeholder="Where did you notice it?"
        />
      </label>
      <label>
        Duration · optional
        <input
          name="duration"
          maxLength={120}
          defaultValue={record?.duration ?? ''}
          placeholder="For example, about 30 minutes"
        />
      </label>

      <label>
        Date &amp; time
        <input
          type="datetime-local"
          name="measuredAt"
          required
          defaultValue={localDateTime(measuredAt)}
        />
      </label>
      <label>
        Additional notes · optional
        <textarea name="notes" maxLength={1000} defaultValue={record?.notes} />
      </label>
    </>
  );
}

export function generalLogData(form: FormData, measuredAt: string) {
  const selected = String(form.get('measuredAt'));
  const intensity = form.get('intensity');
  return {
    measuredAt:
      selected === localDateTime(measuredAt)
        ? measuredAt
        : new Date(selected).toISOString(),
    description: form.get('description'),
    intensity: intensity ? Number(intensity) : null,
    location: String(form.get('location') ?? '').trim() || null,
    duration: String(form.get('duration') ?? '').trim() || null,
    notes: form.get('notes'),
  };
}
