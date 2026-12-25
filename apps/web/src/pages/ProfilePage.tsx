import { ChevronRight, Download, Leaf, Trash2 } from 'lucide-react';
import type { HealthRecord, Kind, Profile } from '../../../../packages/shared/src';
import { SignOutButton } from '../auth/AuthGate';
import { auth } from '../auth/firebase';
import { ProfileForm } from '../features/profile/ProfileForm';

export function ProfilePage({
  profile,
  rows,
  loading,
  error,
  onDocuments,
  onSave,
  onDelete,
}: {
  profile: Profile;
  rows: Record<Kind, HealthRecord[]>;
  loading: boolean;
  error: string;
  onDocuments: () => void;
  onSave: (profile: Partial<Profile>) => Promise<void>;
  onDelete: () => Promise<void>;
}) {
  return (
    <div className="kidney-profile">
      <header className="kidney-profile-heading">
        <h1>Profile</h1>
        <p>
          {profile.name || 'Your profile'}
          {profile.dateOfBirth
            ? ' · Born ' +
              new Date(profile.dateOfBirth + 'T12:00:00').toLocaleDateString(undefined, {
                month: 'short',
                day: 'numeric',
                year: 'numeric',
              })
            : ''}
        </p>
      </header>
      <section className="kidney-profile-account" aria-label="Your account">
        <span className="kidney-profile-avatar" aria-hidden="true">
          {profile.name
            .split(/\s+/)
            .filter(Boolean)
            .slice(0, 2)
            .map((part) => part[0])
            .join('')
            .toUpperCase()}
        </span>
        <div className="kidney-profile-identity">
          <strong>{profile.name}</strong>
          <span>
            {auth?.currentUser ? 'Your connected account' : 'Synthetic demo account'}
          </span>
        </div>
        <SignOutButton />
      </section>
      {loading ? (
        <p role="status">Loading your profile…</p>
      ) : error ? (
        <p role="status">Your profile could not be loaded. Retry below before editing.</p>
      ) : (
        <ProfileForm profile={profile} onDocuments={onDocuments} save={onSave} />
      )}
      <details
        className="kidney-profile-disclosure kidney-profile-data"
        aria-labelledby="profile-data-title"
      >
        <summary>
          <span className="kidney-profile-section-icon">
            <Leaf size={18} />
          </span>
          <span>
            <h2 id="profile-data-title">Privacy &amp; data</h2>
            <small>Export or delete your data</small>
          </span>
          <ChevronRight className="kidney-profile-chevron" size={18} />
        </summary>
        <div className="kidney-profile-disclosure-content">
          <p>
            Medical details are optional. Gemini processes your chat and relevant records
            when you give consent in the companion.
          </p>
          {!auth?.currentUser && (
            <p className="kidney-profile-demo-note">
              You’re exploring the demo. Use synthetic data only.
            </p>
          )}
          <button
            className="kidney-profile-data-action"
            onClick={() => {
              const blob = new Blob(
                [JSON.stringify({ profile, records: rows }, null, 2)],
                { type: 'application/json' },
              );
              const a = document.createElement('a');
              a.href = URL.createObjectURL(blob);
              a.download = 'bean-records.json';
              a.click();
              URL.revokeObjectURL(a.href);
            }}
          >
            <Download size={17} />
            <span>
              <strong>Export my data</strong>
              <small>Download your profile and health records</small>
            </span>
            <ChevronRight size={16} />
          </button>
          <button
            className="kidney-profile-data-action kidney-profile-delete"
            onClick={onDelete}
          >
            <Trash2 size={17} />
            <span>
              <strong>Delete all my data</strong>
              <small>Permanently remove your saved information</small>
            </span>
            <ChevronRight size={16} />
          </button>
        </div>
      </details>
    </div>
  );
}
