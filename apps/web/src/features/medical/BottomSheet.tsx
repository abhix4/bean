import { useEffect, useRef, useState, type ReactNode } from 'react';
import { X } from 'lucide-react';

export function BottomSheet({
  title,
  subtitle,
  onClose,
  children,
}: {
  title: string;
  subtitle: string;
  onClose: () => void;
  children: (requestClose: () => void) => ReactNode;
}) {
  const [closing, setClosing] = useState(false),
    closingRef = useRef(false),
    timer = useRef<number | null>(null);
  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    [],
  );
  const requestClose = () => {
    if (closingRef.current) return;
    closingRef.current = true;
    setClosing(true);
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    timer.current = window.setTimeout(onClose, reduced ? 0 : 240);
  };
  return (
    <div
      className={`kidney-log-overlay fixed [inset:0] left-[50%] [transform:translateX(-50%)] w-[min(430px,_100%)] bg-[#263d3055] backdrop-blur-[3px] z-[50] flex items-end ${closing ? 'is-closing' : ''}`}
      onClick={requestClose}
    >
      <section
        className="exact-log-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-[35px] h-[4px] bg-[#d7ddce] rounded-[3px] [margin:auto]" />
        <div
          data-ui="section-heading"
          className="flex items-center justify-between [margin:26px_0_14px] gap-[10px] [&_h2]:!m-0"
        >
          <h2>{title}</h2>
          <button
            type="button"
            onClick={requestClose}
            aria-label="Close"
            className="grid h-[34px] w-[34px] place-items-center rounded-full !bg-[#f5f5f5] !text-[#626262] !p-0"
          >
            <X size={20} />
          </button>
        </div>
        <p className="text-[#9aa38f] text-[length:var(--type-label)]">{subtitle}</p>
        {children(requestClose)}
      </section>
    </div>
  );
}
