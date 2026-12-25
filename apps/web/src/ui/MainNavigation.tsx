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
    <nav
      data-ui="bottom-nav"
      aria-label="Main navigation"
      className={`
  kidney-nav
  fixed bottom-[0] left-[50%] [transform:translateX(-50%)] w-[min(430px,_100%)]
  bg-[#fafbf7f5] backdrop-blur-[12px] [border-top:1px_solid_#e8ece1] flex
  z-[20] [padding:10px_15px_calc(12px_+_env(safe-area-inset-bottom))]
  [&_a]:relative [&_a]:flex-1 [&_a]:flex [&_a]:flex-col
  [&_a]:items-center [&_a]:gap-[5px] [&_a]:text-[length:var(--type-label)]
  [&_a]:text-[#9ba493] [&_a]:min-h-[43px]
  [&_a_>_span]:[padding:3px_14px] [&_a_>_span]:rounded-[10px]
  [&_[data-active=true]]:text-[#5c785b] [&_[data-active=true]]:font-[600]
  [&_[data-active=true]_>_span]:bg-[#edf2e6] [&_i]:absolute [&_i]:bottom-[-5px]
  [&_i]:w-[3px] [&_i]:h-[3px] [&_i]:bg-[#6f8b60] [&_i]:rounded-full
`}
    >
      {tabs.map(({ id, label, icon: Icon }) => (
        <a
          key={id}
          href={paths[id]}
          className="cursor-pointer touch-manipulation outline-offset-4"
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
          {id === 'agent' ? <b className="stitch-ask-label">{label}</b> : label}
          {path === paths[id] && <i />}
        </a>
      ))}
    </nav>
  );
}
