import { describe, expect, it } from 'vitest';
import { profileDefaults } from '../apps/web/src/features/profile/defaults';

describe('profile defaults', () => {
  const identity = { displayName: 'Sam Taylor', email: 'sam@example.test' };
  it('uses account details and device timezone for missing details without inventing medical data', () => {
    expect(profileDefaults(null, identity, 'Asia/Kolkata')).toEqual({
      name: 'Sam Taylor',
      timezone: 'Asia/Kolkata',
      preferredLanguage: 'English',
      dateOfBirth: null,
      medicalHistory: '',
      prescribedFluidTargetMl: null,
      age: null,
      gender: null,
      ckdStage: null,
      country: null,
      dailyLabMarkers: null,
      onboardingCompletedAt: null,
    });
    expect(profileDefaults({ name: 'Friend' }, identity, 'UTC').name).toBe('Sam Taylor');
  });
  it('preserves saved preferences including UTC and medical details', () => {
    const saved = {
      name: 'Preferred name',
      timezone: 'UTC',
      preferredLanguage: 'Hindi',
      dateOfBirth: '1990-01-02',
      medicalHistory: 'Saved context',
      prescribedFluidTargetMl: 1500,
      age: 37,
      gender: 'non-binary' as const,
      ckdStage: 'unsure' as const,
      country: 'India',
      dailyLabMarkers: ['Creatinine'],
      onboardingCompletedAt: '2026-12-25T00:00:00Z',
    };
    expect(profileDefaults(saved, identity, 'Asia/Kolkata')).toEqual(saved);
  });
  it('handles missing identity and falls back to the account email when its name is absent', () => {
    expect(profileDefaults(null, null, 'UTC').name).toBe('Friend');
    expect(
      profileDefaults(null, { displayName: null, email: 'sam@example.test' }, 'UTC').name,
    ).toBe('sam');
  });
});
