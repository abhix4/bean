import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { X } from 'lucide-react';

export function BottomSheet({
  title,
  subtitle,
  label = title,
  onClose,
  children,
}: {
  title: string;
  subtitle?: string;
  label?: string;
  onClose: () => void;
  children: (requestClose: () => void) => ReactNode;
}) {
  const [closing, setClosing] = useState(false),
    closingRef = useRef(false),
    timer = useRef<number | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => {
      element.close();
      if (timer.current !== null) window.clearTimeout(timer.current);
    };
  }, []);
  const requestClose = () => {
    if (closingRef.current) return;
    closingRef.current = true;
    setClosing(true);
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    timer.current = window.setTimeout(onClose, reduced ? 0 : 240);
  };
  return (
    <dialog
      ref={dialog}
      className={`kidney-log-overlay ${closing ? 'is-closing' : ''}`}
      aria-label={label}
      onCancel={(event) => {
        event.preventDefault();
        requestClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) requestClose();
      }}
    >
      <section className="exact-log-sheet">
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
        {subtitle && <p>{subtitle}</p>}
        {children(requestClose)}
      </section>
    </dialog>
  );
}
