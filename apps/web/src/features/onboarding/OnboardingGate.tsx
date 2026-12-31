import { PageLoader } from '../../ui/PageLoader';
import { useEffect, useState, type ReactNode } from 'react';
import type { Profile } from '../../../../../packages/shared/src';
import { SignOutButton } from '../../auth/AuthGate';
import { BeanMascot } from '../../ui/BeanMascot';
import { ApiError, data as api } from '../../api';
import { deleteAccount } from '../profile/delete-account';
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
  children: (profile: Profile) => ReactNode;
}) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    void api<Profile>('profile', { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) setProfile(data);
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setDeleting(error instanceof ApiError && error.code === 'ACCOUNT_DELETING');
        setError(error instanceof Error ? error.message : 'Could not load your profile.');
      });
    return () => controller.abort();
  }, [attempt]);

  if (!profile && !error) return <PageLoader label="Opening your profile" />;
  if (!profile)
    return (
      <main className="onboarding onboarding-loading">
        <BeanMascot size={54} />
        <p role="alert">{error}</p>
        {deleting && (
          <button
            type="button"
            disabled={busy}
            className="onboarding-primary !flex-none"
            onClick={async () => {
              setBusy(true);
              try {
                await deleteAccount();
              } catch (error) {
                setError(
                  error instanceof Error
                    ? error.message
                    : 'Deletion failed. Please retry.',
                );
              } finally {
                setBusy(false);
              }
            }}
          >
            Retry Delete all my data
          </button>
        )}
        <button
          type="button"
          disabled={busy}
          className="onboarding-primary !flex-none"
          onClick={() => {
            setError('');
            setAttempt((value) => value + 1);
          }}
        >
          Try again
        </button>
        <SignOutButton showEmail={false} />
      </main>
    );
  if (profile.onboardingCompletedAt) return children(profile);

  return (
    <OnboardingScreen identity={identity} profile={profile} onComplete={setProfile} />
  );
}
