import { useEffect, useState, type ReactNode } from 'react';
import type { Profile } from '../../../../../packages/shared/src';
import { SignOutButton } from '../../auth/AuthGate';
import { BeanMascot } from '../../ui/BeanMascot';
import { api } from '../records/client';
import { OnboardingScreen } from './OnboardingScreen';

export type OnboardingIdentity = {
  uid: string;
  displayName: string | null;
  email: string | null;
};

export function OnboardingGate({
  identity,
  children,
}: {
  identity: OnboardingIdentity;
  children: ReactNode;
}) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    void api<Profile>('profile', { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) setProfile(data);
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted)
          setError(
            error instanceof Error ? error.message : 'Could not load your profile.',
          );
      });
    return () => controller.abort();
  }, [attempt]);

  if (!profile)
    return (
      <main className="onboarding onboarding-loading">
        <BeanMascot size={54} />
        {error ? (
          <>
            <p role="alert">{error}</p>
            <button
              type="button"
              className="onboarding-primary !flex-none"
              onClick={() => {
                setError('');
                setAttempt((value) => value + 1);
              }}
            >
              Try again
            </button>
            <SignOutButton showEmail={false} />
          </>
        ) : (
          <p role="status">Opening your profile…</p>
        )}
      </main>
    );
  if (profile.onboardingCompletedAt) return children;

  return (
    <OnboardingScreen identity={identity} profile={profile} onComplete={setProfile} />
  );
}
