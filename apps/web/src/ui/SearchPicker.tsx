import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';

export type PickerOption = { value: string; label: string; category?: string };

type SearchPickerProps = {
  trigger: string;
  label?: string;
  options: readonly PickerOption[];
  value?: string;
  onSelect: (value: string) => void;
  disabled?: boolean;
  searchable?: boolean;
  searchLabel?: string;
  searchPlaceholder?: string;
  emptyMessage?: string;
  showCount?: boolean;
};

export function SearchPicker({
  trigger,
  label,
  options,
  value,
  onSelect,
  disabled,
  searchable = false,
  searchLabel = label ? 'Search ' + label.toLowerCase() : 'Search options',
  searchPlaceholder = 'Search options',
  emptyMessage = 'No matching options.',
  showCount,
}: SearchPickerProps) {
  const panelId = useId();
  const root = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const searchField = useRef<HTMLInputElement>(null);
  const [portalHost, setPortalHost] = useState<HTMLElement | null>(null);
  const [search, setSearch] = useState('');
  const open = portalHost !== null;

  useLayoutEffect(() => {
    const popup = panel.current;
    const anchor = toggle.current;
    if (!portalHost || !popup || !anchor) return;
    popup.showPopover?.();
    positionPanel(anchor, popup);
    const firstFocus =
      searchField.current ??
      popup.querySelector<HTMLButtonElement>(
        '[data-picker-value][aria-pressed="true"]',
      ) ??
      popup.querySelector<HTMLButtonElement>('[data-picker-value]') ??
      popup;
    firstFocus.focus({ preventScroll: true });
    const list = firstFocus.closest('.search-picker-list');
    if (list)
      list.scrollTop +=
        firstFocus.getBoundingClientRect().top - list.getBoundingClientRect().top;

    const dismiss = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!root.current?.contains(target) && !popup.contains(target)) {
        setPortalHost(null);
        setSearch('');
      }
    };
    let frame = 0;
    const updatePosition = (event?: Event) => {
      if (
        event?.type === 'scroll' &&
        event.target instanceof Node &&
        popup.contains(event.target)
      )
        return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => positionPanel(anchor, popup));
    };
    const sizes = new ResizeObserver(() => updatePosition());
    sizes.observe(anchor);
    sizes.observe(popup);
    const viewport = window.visualViewport;
    document.addEventListener('pointerdown', dismiss);
    window.addEventListener('scroll', updatePosition, true);
    window.addEventListener('resize', updatePosition);
    viewport?.addEventListener('scroll', updatePosition);
    viewport?.addEventListener('resize', updatePosition);
    return () => {
      cancelAnimationFrame(frame);
      sizes.disconnect();
      document.removeEventListener('pointerdown', dismiss);
      window.removeEventListener('scroll', updatePosition, true);
      window.removeEventListener('resize', updatePosition);
      viewport?.removeEventListener('scroll', updatePosition);
      viewport?.removeEventListener('resize', updatePosition);
      if (popup.isConnected) popup.hidePopover?.();
    };
  }, [portalHost]);

  function close(restoreFocus: boolean) {
    setPortalHost(null);
    setSearch('');
    if (restoreFocus) toggle.current?.focus({ preventScroll: true });
  }

  function openPicker(anchor: HTMLButtonElement) {
    // A top-layer popover can extend outside the scrollable dialog while
    // remaining in the dialog's accessibility tree.
    const dialog =
      typeof HTMLElement.prototype.showPopover === 'function'
        ? anchor.closest<HTMLElement>('dialog, [role="dialog"], [role="alertdialog"]')
        : null;
    setPortalHost(dialog ?? document.body);
  }

  const terms = searchable ? search.toLowerCase().trim().split(/\s+/) : [];
  const groups = new Map<string, PickerOption[]>();
  let count = 0;
  if (open) {
    for (const option of options) {
      const text = (option.label + ' ' + (option.category ?? '')).toLowerCase();
      if (!terms.every((term) => text.includes(term))) continue;
      const category = option.category ?? '';
      const group = groups.get(category);
      if (group) group.push(option);
      else groups.set(category, [option]);
      count++;
    }
  }

  return (
    <div
      ref={root}
      className="search-picker"
      data-search-picker
      onBlur={(event) => {
        if (
          open &&
          event.relatedTarget &&
          !root.current?.contains(event.relatedTarget) &&
          !panel.current?.contains(event.relatedTarget)
        )
          close(false);
      }}
    >
      <button
        ref={toggle}
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        disabled={disabled}
        className="search-picker-trigger"
        onClick={(event) => (open ? close(true) : openPicker(event.currentTarget))}
        onKeyDown={(event) => {
          if (!open && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
            event.preventDefault();
            openPicker(event.currentTarget);
          }
        }}
      >
        <span>{trigger}</span>
        <ChevronDown size={16} aria-hidden="true" className={open ? 'rotate-180' : ''} />
      </button>
      {portalHost &&
        createPortal(
          <div
            ref={panel}
            id={panelId}
            tabIndex={-1}
            popover="manual"
            className="search-picker-panel"
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                event.preventDefault();
                event.stopPropagation();
                close(true);
              }
              if (event.key === 'Enter' && event.target === searchField.current)
                event.preventDefault();
              if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
              const buttons = [
                ...event.currentTarget.querySelectorAll<HTMLButtonElement>(
                  '[data-picker-value]',
                ),
              ];
              if (!buttons.length) return;
              event.preventDefault();
              const index = buttons.indexOf(event.target as HTMLButtonElement);
              if (event.key === 'ArrowDown')
                buttons[(index + 1) % buttons.length].focus();
              else if (index <= 0) (searchField.current ?? buttons.at(-1))?.focus();
              else buttons[index - 1].focus();
            }}
          >
            {searchable && (
              <input
                ref={searchField}
                value={search}
                onChange={(event) => {
                  event.stopPropagation();
                  setSearch(event.target.value);
                }}
                type="search"
                autoComplete="off"
                aria-label={searchLabel}
                placeholder={searchPlaceholder}
                className="search-picker-search"
              />
            )}
            {(showCount || count === 0) && (
              <p role="status" className="search-picker-status">
                {count === 0
                  ? emptyMessage
                  : `${count} ${count === 1 ? 'entry' : 'entries'}`}
              </p>
            )}
            {count > 0 && (
              <div className="search-picker-list">
                {[...groups].map(([category, entries]) => (
                  <div
                    key={category}
                    className={category ? 'search-picker-group' : undefined}
                  >
                    {category && <h3 className="search-picker-category">{category}</h3>}
                    <ul role="list">
                      {entries.map((option) => (
                        <li key={option.value}>
                          <button
                            type="button"
                            className="search-picker-option"
                            data-picker-value={option.value}
                            aria-pressed={
                              value === undefined ? undefined : value === option.value
                            }
                            onClick={() => {
                              onSelect(option.value);
                              close(true);
                            }}
                          >
                            <span>{option.label}</span>
                            {value === option.value && (
                              <Check size={16} aria-hidden="true" />
                            )}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </div>,
          portalHost,
        )}
    </div>
  );
}

function positionPanel(anchor: HTMLElement, popup: HTMLElement) {
  const edge = 8;
  const gap = 4;
  const rect = anchor.getBoundingClientRect();
  const viewport = window.visualViewport;
  const left = viewport?.offsetLeft ?? 0;
  const top = viewport?.offsetTop ?? 0;
  const right = left + (viewport?.width ?? document.documentElement.clientWidth);
  const bottom = top + (viewport?.height ?? document.documentElement.clientHeight);
  const width = Math.min(Math.max(rect.width, 224), Math.max(0, right - left - edge * 2));

  popup.style.width = width + 'px';
  popup.style.maxHeight = 'none';
  const naturalHeight = popup.getBoundingClientRect().height;
  const below = bottom - rect.bottom - gap - edge;
  const above = rect.top - top - gap - edge;
  const placeAbove = naturalHeight > below && above > below;
  popup.style.maxHeight = Math.max(0, placeAbove ? above : below) + 'px';
  const height = popup.getBoundingClientRect().height;
  popup.style.left =
    Math.max(left + edge, Math.min(rect.left, right - edge - width)) + 'px';
  popup.style.top = (placeAbove ? rect.top - gap - height : rect.bottom + gap) + 'px';
}

export function SearchSelect({
  label,
  options,
  value,
  defaultValue,
  onChange,
  name,
  disabled,
  placeholder = 'Choose an option',
}: {
  label: string;
  options: readonly (PickerOption | string)[];
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  name?: string;
  disabled?: boolean;
  placeholder?: string;
}) {
  const [selection, setSelection] = useState(defaultValue);
  const submissionField = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const form = submissionField.current?.form;
    if (!form || value !== undefined) return;
    const reset = () => setSelection(defaultValue);
    form.addEventListener('reset', reset);
    return () => form.removeEventListener('reset', reset);
  }, [defaultValue, value]);

  const entries = options.map((option) =>
    typeof option === 'string' ? { value: option, label: option } : option,
  );
  const current =
    entries.find((entry) => entry.value === (value ?? selection)) ?? entries[0];
  return (
    <>
      {name && current && (
        <input
          ref={submissionField}
          type="hidden"
          name={name}
          value={current.value}
          disabled={disabled}
        />
      )}
      <SearchPicker
        label={label}
        trigger={current?.label ?? placeholder}
        options={entries}
        value={current?.value}
        onSelect={(next) => {
          if (value === undefined) setSelection(next);
          onChange?.(next);
        }}
        disabled={disabled || !entries.length}
      />
    </>
  );
}
