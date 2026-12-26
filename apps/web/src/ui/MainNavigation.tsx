import { Activity, Home, Pill, User } from 'lucide-react';
import { paths } from '../pages/navigation';
import { BeanMascot } from './BeanMascot';

const tabs = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'records', label: 'Records', icon: Activity },
  { id: 'agent', label: 'Ask Bean', icon: BeanMascot },
  { id: 'medicines', label: 'Medicines', icon: Pill },
  { id: 'profile', label: 'Profile', icon: User },
] as const;

type Tab = (typeof tabs)[number]['id'];

export function MainNavigation({
  active,
  path,
  onNavigate,
}: {
  active: Tab;
  path: string;
  onNavigate: (href: string) => void;
}) {
  return (
    <nav data-ui="bottom-nav" aria-label="Main navigation" className="kidney-nav">
      <div className="nav-inner">
        <span className="nav-brand" aria-hidden="true">
          <BeanMascot size={36} /> Bean
        </span>
        {tabs.map(({ id, label, icon: Icon }) => (
          <a
            key={id}
            href={paths[id]}
            className="nav-link"
            data-active={active === id}
            data-bean={id === 'agent'}
            aria-current={
              path === paths[id] ? 'page' : active === id ? 'location' : undefined
            }
            onClick={(event) => {
              if (
                event.defaultPrevented ||
                event.button !== 0 ||
                event.metaKey ||
                event.ctrlKey ||
                event.shiftKey ||
                event.altKey
              )
                return;
              event.preventDefault();
              onNavigate(paths[id]);
            }}
          >
            <span>
              <Icon size={21} />
            </span>
            {label}
          </a>
        ))}
      </div>
    </nav>
  );
}
