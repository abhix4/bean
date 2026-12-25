import { SearchPicker } from '../../ui/SearchPicker';
import { useState } from 'react';
import { Check, ChevronRight } from 'lucide-react';
import { type Profile } from '../../../../../packages/shared/src';

export function ProfileForm({
  profile,
  onDocuments,
  save,
}: {
  profile: Profile;
  onDocuments: () => void;
  save: (p: Profile) => Promise<void>;
}) {
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [timezone, setTimezone] = useState(profile.timezone);
  const timezoneOptions = [
    ...new Set([
      profile.timezone,
      Intl.DateTimeFormat().resolvedOptions().timeZone,
      'UTC',
      'Asia/Kolkata',
      'America/New_York',
      'Europe/London',
      ...(Intl.supportedValuesOf?.('timeZone') ?? []),
    ]),
  ]
    .filter(Boolean)
    .map((zone) => ({ value: zone, label: zone }));
  return (
    <form
      className="kidney-profile-form"
      onInvalidCapture={(e) => {
        const panel = (e.target as HTMLElement).closest('details');
        if (panel) panel.open = true;
      }}
      onChange={() => {
        setSaved(false);
        setDirty(true);
      }}
      onSubmit={async (e) => {
        e.preventDefault();
        if (saving) return;
        const f = new FormData(e.currentTarget);
        setError('');
        setSaving(true);
        setSaved(false);
        try {
          await save({
            name: String(f.get('name')).trim(),
            timezone: String(f.get('timezone')).trim(),
            preferredLanguage: String(f.get('language')).trim(),
            dateOfBirth: f.get('dob') ? String(f.get('dob')) : null,
            medicalHistory: String(f.get('history')),
            prescribedFluidTargetMl: f.get('target') ? Number(f.get('target')) : null,
          });
          setSaved(true);
          setDirty(false);
        } catch (err) {
          setError((err as Error).message);
        } finally {
          setSaving(false);
        }
      }}
    >
      <fieldset disabled={saving} className="stitch-profile-fields">
        <section className="stitch-profile-target">
          <label>
            Clinician-prescribed fluid target (ml)
            <div className="stitch-inline-quantity">
              <input
                name="target"
                aria-label="Clinician-prescribed fluid target (ml)"
                type="number"
                min="1"
                step="any"
                placeholder="Not set"
                defaultValue={profile.prescribedFluidTargetMl ?? ''}
                aria-describedby="profile-target-help"
              />
              <span>mL / day</span>
            </div>
          </label>
          <p id="profile-target-help" className="kidney-profile-help">
            Only add a target if your clinician has prescribed one.
          </p>
        </section>
        <section className="exact-profile-markers">
          <div>
            <span>Daily markers on Home</span>
            <small>5 active</small>
          </div>
          <div className="exact-marker-chips">
            {['Fluid', 'BP', 'Urine', 'Symptoms', 'Labs'].map((marker) => (
              <span key={marker}>{marker}</span>
            ))}
          </div>
        </section>
        <section className="stitch-profile-timezone">
          <label>
            Time zone
            <input
              name="timezone"
              required
              value={timezone}
              onChange={(event) => setTimezone(event.target.value)}
            />
          </label>
          <SearchPicker
            trigger="Choose time zone"
            options={timezoneOptions}
            value={timezone}
            onSelect={(zone) => {
              setTimezone(zone);
              setSaved(false);
              setDirty(true);
            }}
          />
        </section>
        <button
          type="button"
          className="stitch-profile-document-link"
          onClick={onDocuments}
        >
          <span>
            <small>Documents &amp; reports</small>
            <strong>Lab PDFs &amp; prescriptions</strong>
          </span>
          <ChevronRight size={18} />
        </button>
        <section className="exact-medical-background">
          <label>
            Kidney health history <span>· optional</span>
            <textarea
              name="history"
              maxLength={4000}
              rows={2}
              placeholder="Medical background you want to keep in context"
              defaultValue={profile.medicalHistory}
            />
          </label>
        </section>
        <details className="stitch-profile-personal">
          <summary>Advanced care preferences</summary>
          <label>
            Your name
            <input
              name="name"
              autoComplete="name"
              required
              maxLength={80}
              defaultValue={profile.name}
            />
          </label>
          <label>
            Date of birth <span>· optional</span>
            <input
              name="dob"
              type="date"
              autoComplete="bday"
              defaultValue={profile.dateOfBirth || ''}
            />
          </label>
          <label>
            Language
            <input
              name="language"
              required
              maxLength={60}
              defaultValue={profile.preferredLanguage}
            />
          </label>
        </details>
      </fieldset>
      {error && (
        <p className="kidney-profile-error" role="alert">
          {error}
        </p>
      )}
      <div className="kidney-profile-save-area">
        {
          <button type="submit" disabled={saving} className="kidney-profile-save">
            <Check size={17} />
            {saving ? 'Saving…' : 'Save my profile'}
          </button>
        }
        <span role="status">
          {saving
            ? 'Saving your details…'
            : saved
              ? 'Your changes are saved.'
              : dirty
                ? 'You have unsaved changes.'
                : ''}
        </span>
      </div>
    </form>
  );
}
