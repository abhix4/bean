import type { Profile } from '../../../../../packages/shared/src';

type Identity = { displayName: string | null; email: string | null } | null;

export function profileDefaults(
  saved: Partial<Profile> | null,
  identity: Identity,
  timezone: string,
): Profile {
  const accountName = identity?.displayName?.trim() || identity?.email?.split('@')[0];
  const savedName = saved?.name?.trim();
  return {
    name: (savedName && savedName !== 'Friend'
      ? savedName
      : accountName || savedName || 'Friend'
    ).slice(0, 80),
    timezone: saved?.timezone || timezone,
    preferredLanguage: saved?.preferredLanguage || 'English',
    dateOfBirth: saved?.dateOfBirth ?? null,
    medicalHistory: saved?.medicalHistory ?? '',
    prescribedFluidTargetMl: saved?.prescribedFluidTargetMl ?? null,
    age: saved?.age ?? null,
    gender: saved?.gender ?? null,
    ckdStage: saved?.ckdStage ?? null,
    country: saved?.country ?? null,
    dailyLabMarkers: saved?.dailyLabMarkers ?? null,
    onboardingCompletedAt: saved?.onboardingCompletedAt ?? null,
  };
}
