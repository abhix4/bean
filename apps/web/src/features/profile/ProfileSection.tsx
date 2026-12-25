import type { ReactNode } from 'react';
import { ChevronDown, type LucideIcon } from 'lucide-react';

export function ProfileSection({
  title,
  description,
  icon: Icon,
  children,
}: {
  title: string;
  description: string;
  icon: LucideIcon;
  children: ReactNode;
}) {
  return (
    <details className="profile-section">
      <summary>
        <span className="profile-icon">
          <Icon size={18} aria-hidden="true" />
        </span>
        <span className="profile-row-copy">
          <strong>{title}</strong>
          <small>{description}</small>
        </span>
        <ChevronDown className="profile-section-chevron" size={17} aria-hidden="true" />
      </summary>
      <div className="profile-section-body">{children}</div>
    </details>
  );
}
