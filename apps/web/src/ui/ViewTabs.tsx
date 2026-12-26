import type { LucideIcon } from 'lucide-react';

export function ViewTabs<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly (readonly [T, string, LucideIcon])[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className="view-tabs" role="tablist" aria-label={label}>
      {options.map(([id, title, Icon], index) => (
        <button
          type="button"
          role="tab"
          key={id}
          aria-selected={id === value}
          tabIndex={id === value ? 0 : -1}
          onClick={() => onChange(id)}
          onKeyDown={(event) => {
            const count = options.length;
            const next = {
              ArrowRight: (index + 1) % count,
              ArrowLeft: (index + count - 1) % count,
              Home: 0,
              End: count - 1,
            }[event.key];
            if (next === undefined) return;
            event.preventDefault();
            event.currentTarget.parentElement?.querySelectorAll('button')[next].focus();
            onChange(options[next][0]);
          }}
        >
          <Icon size={17} aria-hidden="true" />
          {title}
        </button>
      ))}
    </div>
  );
}
