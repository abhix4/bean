import { useId, useRef, useState, type FormEvent, type ReactNode, type Ref } from 'react';
import {
  Check,
  ChevronDown,
  Droplets,
  Globe2,
  HeartPulse,
  UserRound,
} from 'lucide-react';
import type { Profile } from '../../../../../packages/shared/src';
import { BeanMascot } from '../../ui/BeanMascot';
import { SearchPicker, SearchSelect } from '../../ui/SearchPicker';
import { LabMarkerSelection } from './LabMarkerSelection';
import { ProfileSection } from './ProfileSection';
import { ckdStageOptions, genderOptions } from './profile-options';

function profileDraft(profile: Profile) {
  return {
    name: profile.name,
    timezone: profile.timezone,
    preferredLanguage: profile.preferredLanguage,
    dateOfBirth: profile.dateOfBirth ?? '',
    medicalHistory: profile.medicalHistory,
    target: profile.prescribedFluidTargetMl?.toString() ?? '',
    age: profile.age?.toString() ?? '',
    gender: profile.gender ?? ('' as const),
    ckdStage: profile.ckdStage ?? ('' as const),
    country: profile.country ?? '',
    dailyLabMarkers: profile.dailyLabMarkers,
  };
}

type ProfileDraft = ReturnType<typeof profileDraft>;

function profileUpdate(draft: ProfileDraft) {
  return {
    name: draft.name.trim(),
    timezone: draft.timezone.trim(),
    preferredLanguage: draft.preferredLanguage.trim(),
    dateOfBirth: draft.dateOfBirth || null,
    medicalHistory: draft.medicalHistory,
    prescribedFluidTargetMl: draft.target ? Number(draft.target) : null,
    age: draft.age ? Number(draft.age) : null,
    gender: draft.gender || null,
    ckdStage: draft.ckdStage || null,
    country: draft.country.trim() || null,
    dailyLabMarkers: draft.dailyLabMarkers,
  };
}

export function ProfileHeading({
  headingRef,
  children,
}: {
  headingRef?: Ref<HTMLHeadingElement>;
  children?: ReactNode;
}) {
  return (
    <header className="profile-heading">
      <span className="profile-mascot">
        <BeanMascot size={30} />
      </span>
      <div className="profile-heading-copy">
        <h1 ref={headingRef} tabIndex={-1}>
          Profile
        </h1>
        <p>Care plan &amp; preferences</p>
      </div>
      {children}
    </header>
  );
}

export function ProfileForm({
  profile,
  save,
  documents,
  children,
}: {
  profile: Profile;
  documents: ReactNode;
  children: ReactNode;
  save: (p: Partial<Profile>) => Promise<void>;
}) {
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [draft, setDraft] = useState(() => profileDraft(profile));
  const heading = useRef<HTMLHeadingElement>(null);
  const formId = useId();
  const update = profileUpdate(draft);
  const dirty =
    JSON.stringify(update) !== JSON.stringify(profileUpdate(profileDraft(profile)));

  function change<K extends keyof ProfileDraft>(field: K, value: ProfileDraft[K]) {
    setDraft((previous) => ({ ...previous, [field]: value }));
    setSaved(false);
    setError('');
  }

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
  const stageLabel = profile.ckdStage
    ? ckdStageOptions.find(({ value }) => value === profile.ckdStage)?.label
    : undefined;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!dirty || saving) return;
    setError('');
    setSaving(true);
    setSaved(false);
    try {
      await save(update);
      setSaved(true);
      heading.current?.focus({ preventScroll: true });
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not save your profile.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <ProfileHeading headingRef={heading}>
        {(dirty || saving) && (
          <button type="submit" form={formId} disabled={saving} className="profile-save">
            <Check size={16} aria-hidden="true" />
            {saving ? 'Saving…' : 'Save my profile'}
          </button>
        )}
      </ProfileHeading>
      <div className="profile-save-feedback">
        {error && (
          <p className="profile-save-error" role="alert">
            {error}
          </p>
        )}
        <p role="status">{saved ? 'Your changes are saved.' : ''}</p>
      </div>
      {children}
      <form
        id={formId}
        className="profile-preferences"
        onInvalidCapture={(event) => {
          const panel = (event.target as HTMLElement).closest('details');
          if (panel) panel.open = true;
        }}
        onSubmit={submit}
      >
        <fieldset disabled={saving} className="profile-settings">
          <section className="profile-care-card" aria-labelledby="profile-target-title">
            <label className="profile-field">
              <span className="profile-card-title" id="profile-target-title">
                <span className="profile-icon">
                  <Droplets size={18} aria-hidden="true" />
                </span>
                <span>Daily fluid target</span>
              </span>
              <span className="profile-unit-field">
                <input
                  name="target"
                  aria-label="Clinician-prescribed fluid target (ml)"
                  type="number"
                  min="1"
                  step="any"
                  placeholder="Not set"
                  value={draft.target}
                  onChange={(event) => change('target', event.target.value)}
                  aria-describedby="profile-target-help"
                />
                <span>mL / day</span>
              </span>
            </label>
            <p id="profile-target-help">
              Only add a target if your clinician has prescribed one.
            </p>
          </section>
          <details className="profile-care-card profile-markers">
            <summary aria-label="Customize daily markers">
              <span className="profile-marker-heading">
                <strong>Daily markers</strong>
                <span className="profile-customize">
                  Customize <ChevronDown size={15} aria-hidden="true" />
                </span>
              </span>
              {draft.dailyLabMarkers?.length ? (
                <span className="profile-marker-preview">
                  {draft.dailyLabMarkers.map((marker) => (
                    <span key={marker}>{marker}</span>
                  ))}
                </span>
              ) : (
                <small>Choose which lab results appear on Home.</small>
              )}
            </summary>
            <LabMarkerSelection
              value={draft.dailyLabMarkers ?? []}
              onChange={(next) => {
                const isSavedSelection =
                  next.length === (profile.dailyLabMarkers?.length ?? 0) &&
                  next.every((marker) => profile.dailyLabMarkers?.includes(marker));
                change(
                  'dailyLabMarkers',
                  isSavedSelection ? profile.dailyLabMarkers : next,
                );
              }}
            />
          </details>
          {documents}
          <ProfileSection
            title="Personal details"
            description="Name, age, gender and country"
            icon={UserRound}
          >
            <label className="profile-field">
              Your name
              <input
                name="name"
                autoComplete="name"
                required
                maxLength={80}
                value={draft.name}
                onChange={(event) => change('name', event.target.value)}
              />
            </label>
            <div className="profile-field-pair">
              <label className="profile-field">
                <span>
                  Age at setup <small>optional</small>
                </span>
                <input
                  name="age"
                  type="number"
                  min={0}
                  max={130}
                  step={1}
                  value={draft.age}
                  onChange={(event) => change('age', event.target.value)}
                />
              </label>
              <div className="profile-field">
                <span>
                  Gender <small>optional</small>
                </span>
                <SearchSelect
                  label="Gender"
                  name="gender"
                  options={genderOptions}
                  value={draft.gender}
                  onChange={(value) => change('gender', value as ProfileDraft['gender'])}
                />
              </div>
            </div>
            <label className="profile-field">
              <span>
                Date of birth <small>optional</small>
              </span>
              <input
                name="dob"
                type="date"
                autoComplete="bday"
                value={draft.dateOfBirth}
                onChange={(event) => change('dateOfBirth', event.target.value)}
              />
            </label>
            <label className="profile-field">
              <span>
                Country <small>optional</small>
              </span>
              <input
                name="country"
                autoComplete="country-name"
                maxLength={80}
                value={draft.country}
                onChange={(event) => change('country', event.target.value)}
              />
            </label>
          </ProfileSection>

          <ProfileSection
            title="Kidney health"
            description={stageLabel ?? 'CKD stage and medical history'}
            icon={HeartPulse}
          >
            <div className="profile-field">
              <span>
                CKD stage <small>optional</small>
              </span>
              <SearchSelect
                label="CKD stage"
                name="ckdStage"
                options={ckdStageOptions}
                value={draft.ckdStage}
                onChange={(value) =>
                  change('ckdStage', value as ProfileDraft['ckdStage'])
                }
              />
            </div>
            <label className="profile-field">
              <span>
                Kidney health history <small>optional</small>
              </span>
              <textarea
                name="history"
                maxLength={4000}
                rows={3}
                value={draft.medicalHistory}
                onChange={(event) => change('medicalHistory', event.target.value)}
              />
            </label>
          </ProfileSection>

          <ProfileSection
            title="Language and region"
            description={`${profile.preferredLanguage} · ${profile.timezone}`}
            icon={Globe2}
          >
            <label className="profile-field">
              Language
              <input
                name="language"
                required
                maxLength={60}
                value={draft.preferredLanguage}
                onChange={(event) => change('preferredLanguage', event.target.value)}
              />
            </label>
            <label className="profile-field">
              Time zone
              <input
                name="timezone"
                required
                value={draft.timezone}
                onChange={(event) => change('timezone', event.target.value)}
              />
            </label>
            <SearchPicker
              trigger="Choose time zone"
              options={timezoneOptions}
              value={draft.timezone}
              onSelect={(zone) => change('timezone', zone)}
            />
          </ProfileSection>
        </fieldset>
      </form>
    </>
  );
}
