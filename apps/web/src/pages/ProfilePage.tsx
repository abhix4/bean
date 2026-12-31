import { Download, ShieldCheck, Trash2 } from 'lucide-react';
import type { HealthRecord, Kind, Profile } from '../../../../packages/shared/src';
import { SignOutButton } from '../auth/AuthGate';
import { auth } from '../auth/firebase';
import { ProfileForm, ProfileHeading } from '../features/profile/ProfileForm';
import { ProfileSection } from '../features/profile/ProfileSection';
import '../features/profile/profile-page.css';

export function ProfilePage({
  profile,
  rows,
  loading,
  error,
  onSave,
  onDelete,
}: {
  profile: Profile;
  rows: Record<Kind, HealthRecord[]>;
  loading: boolean;
  error: string;
  onSave: (profile: Partial<Profile>) => Promise<void>;
  onDelete: () => Promise<void>;
}) {
  const user = auth?.currentUser;
  const initials = profile.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();

  function exportData() {
    const blob = new Blob([JSON.stringify({ profile, records: rows }, null, 2)], {
      type: 'application/json',
    });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'bean-records.json';
    link.click();
    URL.revokeObjectURL(link.href);
  }

  const account = (
    <div className="profile-account" role="group" aria-label="Your account">
      <span className="profile-avatar" aria-hidden="true">
        {initials}
      </span>
      <div className="profile-account-identity">
        <strong>{profile.name}</strong>
        <span>{user?.email || (user ? 'Google account' : 'Synthetic demo account')}</span>
      </div>
      <div className="profile-account-sign-out">
        <SignOutButton showEmail={false} />
      </div>
    </div>
  );

  return (
    <div className="profile-screen">
      {!loading && !error ? (
        <ProfileForm profile={profile} save={onSave}>
          {account}
        </ProfileForm>
      ) : (
        <>
          <ProfileHeading />
          {account}
          <p role="status">
            {loading
              ? 'Loading your profile…'
              : 'Your profile could not be loaded. Retry below before editing.'}
          </p>
        </>
      )}
      <ProfileSection
        title="Privacy & data"
        description="Export or delete your data"
        icon={ShieldCheck}
      >
        <p>
          Gemini processes your chat and relevant records when you give consent in Ask
          Bean. You can change that permission there.
        </p>
        {!user && <p>You’re exploring the demo. Use synthetic data only.</p>}
        <button
          type="button"
          className="profile-data-action"
          disabled={loading || !!error}
          onClick={exportData}
        >
          <Download size={17} aria-hidden="true" />
          <span className="profile-row-copy">
            <strong>Export my data</strong>
            <small>Download your profile and health records</small>
          </span>
        </button>
        <button
          type="button"
          className="profile-data-action profile-delete"
          onClick={onDelete}
        >
          <Trash2 size={17} aria-hidden="true" />
          <span className="profile-row-copy">
            <strong>Delete all my data</strong>
            <small>Permanently remove your saved information</small>
          </span>
        </button>
      </ProfileSection>
    </div>
  );
}
