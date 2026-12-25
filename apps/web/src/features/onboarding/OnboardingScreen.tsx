import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight, Mail, ShieldCheck } from 'lucide-react';
import { onboardingSchema, type Profile } from '../../../../../packages/shared/src';
import { SignOutButton } from '../../auth/AuthGate';
import { geminiConsentStorageKey } from '../../auth/firebase';
import { BeanMascot } from '../../ui/BeanMascot';
import { SearchSelect } from '../../ui/SearchPicker';
import { LabMarkerSelection } from '../profile/LabMarkerSelection';
import { profileDefaults } from '../profile/defaults';
import { ckdStageOptions, genderOptions } from '../profile/profile-options';
import { api } from '../records/client';
import type { OnboardingIdentity } from './OnboardingGate';
import './onboarding.css';

const steps = ['About you', 'Kidney health', 'Tracking preferences'];

export function OnboardingScreen({
  identity,
  profile,
  onComplete,
}: {
  identity: OnboardingIdentity;
  profile: Profile;
  onComplete: (profile: Profile) => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [step, setStep] = useState(0);
  const [name, setName] = useState(
    () => profileDefaults(profile, identity, profile.timezone).name,
  );
  const [age, setAge] = useState(profile.age == null ? '' : String(profile.age));
  const [gender, setGender] = useState<string>(profile.gender ?? '');
  const [stage, setStage] = useState<string>(profile.ckdStage ?? '');
  const [country, setCountry] = useState(profile.country ?? '');
  const [dailyLabMarkers, setDailyLabMarkers] = useState(profile.dailyLabMarkers ?? []);
  const [consent, setConsent] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const finalStep = step === steps.length - 1;

  useEffect(() => {
    heading.current?.focus();
  }, [step]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setError('');
    if (step === 0 && !name.trim()) {
      setError('Enter your name.');
      return;
    }
    if (!finalStep) {
      setStep(step + 1);
      return;
    }

    const result = onboardingSchema.safeParse({
      name,
      age: age === '' ? null : Number(age),
      gender: gender || null,
      ckdStage: stage || null,
      country: country.trim() || null,
      dailyLabMarkers,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || profile.timezone,
    });
    if (!result.success) {
      setError('Check your profile details and try again.');
      return;
    }

    setSaving(true);
    try {
      const saved = await api<Profile>('profile/onboarding', {
        method: 'POST',
        body: JSON.stringify(result.data),
      });
      try {
        const key = geminiConsentStorageKey(identity.uid);
        if (consent) localStorage.setItem(key, 'true');
        else localStorage.removeItem(key);
      } catch {
        // Ask Bean defaults to consent off if browser storage is unavailable.
      }
      onComplete(saved);
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not save your setup.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="onboarding">
      <header className="onboarding-header">
        <div className="onboarding-header-row">
          <div className="onboarding-brand">
            <span>
              <BeanMascot size={30} />
            </span>
            <span className="onboarding-step">
              Step {step + 1} of {steps.length}
            </span>
          </div>
          <div className="onboarding-sign-out">
            <SignOutButton showEmail={false} />
          </div>
        </div>
        <div
          className="onboarding-progress"
          role="progressbar"
          aria-label="Setup progress"
          aria-valuemin={1}
          aria-valuemax={steps.length}
          aria-valuenow={step + 1}
        >
          {steps.map((title, index) => (
            <span key={title} data-reached={index <= step} aria-hidden="true" />
          ))}
        </div>
      </header>

      <div className="onboarding-title">
        <h1 ref={heading} tabIndex={-1}>
          {steps[step]}
        </h1>
        {step === 1 && (
          <p>
            Use the CKD stage your clinician gave you. You can choose “I don’t know” if
            you’re unsure.
          </p>
        )}
      </div>

      <form className="onboarding-form" onSubmit={submit}>
        <fieldset disabled={saving} className="onboarding-body">
          {step === 0 && (
            <div className="onboarding-card">
              {identity.email && (
                <label className="onboarding-field">
                  Email
                  <span className="onboarding-account-email">
                    <Mail size={16} aria-hidden="true" />
                    <input type="email" readOnly value={identity.email} />
                  </span>
                </label>
              )}
              <label className="onboarding-field">
                Name
                <input
                  autoComplete="name"
                  required
                  maxLength={80}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                />
              </label>
              <div className="onboarding-personal-grid">
                <label className="onboarding-field">
                  <span>
                    Age <small>optional</small>
                  </span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={130}
                    step={1}
                    value={age}
                    onChange={(event) => setAge(event.target.value)}
                  />
                </label>
                <div className="onboarding-field">
                  <span>
                    Gender <small>optional</small>
                  </span>
                  <SearchSelect
                    label="Gender"
                    value={gender}
                    onChange={setGender}
                    options={genderOptions}
                  />
                </div>
              </div>
            </div>
          )}
          {step === 1 && (
            <div className="onboarding-card">
              <div className="onboarding-field">
                <span>
                  CKD stage <small>optional</small>
                </span>
                <SearchSelect
                  label="CKD stage"
                  value={stage}
                  onChange={setStage}
                  options={ckdStageOptions}
                />
              </div>
            </div>
          )}
          {step === 2 && (
            <>
              <div className="onboarding-card onboarding-marker-card">
                <LabMarkerSelection
                  value={dailyLabMarkers}
                  onChange={setDailyLabMarkers}
                />
              </div>
              <div className="onboarding-card">
                <label className="onboarding-field">
                  <span>
                    Country <small>optional</small>
                  </span>
                  <input
                    autoComplete="country-name"
                    maxLength={80}
                    value={country}
                    onChange={(event) => setCountry(event.target.value)}
                  />
                </label>
              </div>
              <label className="onboarding-consent">
                <span className="onboarding-consent-icon" aria-hidden="true">
                  <ShieldCheck size={20} />
                </span>
                <span className="onboarding-consent-copy">
                  <strong>Sharing with Gemini</strong>
                  <span>
                    Allow Gemini to process my chat and relevant health records when I use
                    Ask Bean. You can change this in chat.
                  </span>
                </span>
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(event) => setConsent(event.target.checked)}
                />
              </label>
            </>
          )}
          {error && (
            <p className="onboarding-error" role="alert">
              {error}
            </p>
          )}
        </fieldset>

        <footer className="onboarding-actions">
          {step > 0 && (
            <button
              type="button"
              className="onboarding-back"
              disabled={saving}
              onClick={() => {
                setError('');
                setStep(step - 1);
              }}
            >
              <ArrowLeft size={17} aria-hidden="true" /> Back
            </button>
          )}
          <button type="submit" disabled={saving} className="onboarding-primary">
            {saving ? 'Saving…' : finalStep ? 'Finish setup' : 'Continue'}
            {!saving && <ArrowRight size={17} aria-hidden="true" />}
          </button>
        </footer>
      </form>
    </main>
  );
}
