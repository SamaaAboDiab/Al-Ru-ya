'use client';

import { Check, ChevronDown } from 'lucide-react';
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';

type Option = { value: string; label: string };

type Props = {
  label: string;
  name?: string;
  options: Option[];
  placeholder: string;
  defaultValue?: string;
  required?: boolean;
  error?: string;
  compact?: 'month' | 'year';
  onChange?: (value: string) => void;
};

/** Scrollable in-page dropdown that stays open while its options are being scrolled. */
export function SelectField({ label, name, options, placeholder, defaultValue = '', required, error, compact, onChange }: Props) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const [value, setValue] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(Math.max(0, options.findIndex((option) => option.value === defaultValue)));
  const selected = options.find((option) => option.value === value);

  useEffect(() => {
    let pointerStart: { id: number; x: number; y: number; outside: boolean } | null = null;
    function onPointerDown(event: PointerEvent) {
      pointerStart = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        outside: Boolean(root.current && !root.current.contains(event.target as Node)),
      };
    }
    function onPointerUp(event: PointerEvent) {
      if (!pointerStart || pointerStart.id !== event.pointerId) return;
      const moved = Math.hypot(event.clientX - pointerStart.x, event.clientY - pointerStart.y) > 8;
      const endedOutside = Boolean(root.current && !root.current.contains(event.target as Node));
      if (pointerStart.outside && endedOutside && !moved) setOpen(false);
      pointerStart = null;
    }
    function onPointerCancel() {
      pointerStart = null;
    }
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('pointerup', onPointerUp);
    document.addEventListener('pointercancel', onPointerCancel);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('pointerup', onPointerUp);
      document.removeEventListener('pointercancel', onPointerCancel);
    };
  }, []);

  function choose(option: Option) {
    setValue(option.value);
    onChange?.(option.value);
    setOpen(false);
  }

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      setOpen(true);
      setActiveIndex((current) => {
        if (!options.length) return 0;
        if (!open) {
          const selectedIndex = options.findIndex((option) => option.value === value);
          if (selectedIndex >= 0) return selectedIndex;
          return event.key === 'ArrowDown' ? 0 : options.length - 1;
        }
        if (event.key === 'ArrowDown') return Math.min(options.length - 1, current + 1);
        return Math.max(0, current - 1);
      });
    } else if (event.key === 'Enter' && open && options[activeIndex]) {
      event.preventDefault();
      choose(options[activeIndex]);
    } else if (event.key === 'Escape') {
      setOpen(false);
    }
  }

  return (
    <div className={`field select-field${compact ? ` select-field-compact select-field-compact-${compact}` : ''}`} ref={root}>
      <span className="field-label" id={`${id}-label`}>{label}</span>
      {name && <input type="hidden" name={name} value={value} />}
      <button
        type="button"
        className="select-trigger"
        role="combobox"
        aria-labelledby={`${id}-label`}
        aria-haspopup="listbox"
        aria-controls={`${id}-listbox`}
        aria-expanded={open}
        aria-required={required || undefined}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        aria-activedescendant={open && options[activeIndex] ? `${id}-option-${activeIndex}` : undefined}
        onClick={() => {
          if (!open) setActiveIndex(Math.max(0, options.findIndex((option) => option.value === value)));
          setOpen((current) => !current);
        }}
        onKeyDown={onKeyDown}
      >
        <span className={selected ? 'select-trigger-value' : 'select-trigger-placeholder'}>
          {selected?.label ?? placeholder}
        </span>
        <ChevronDown size={18} aria-hidden className={open ? 'select-chevron is-open' : 'select-chevron'} />
      </button>
      {open && (
        <div className="select-menu" id={`${id}-listbox`} role="listbox" aria-labelledby={`${id}-label`}>
          {options.map((option, index) => (
            <button
              type="button"
              role="option"
              id={`${id}-option-${index}`}
              key={option.value}
              className="select-option"
              aria-selected={option.value === value}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => choose(option)}
            >
              <span>{option.label}</span>
              {option.value === value && <Check size={17} aria-hidden />}
            </button>
          ))}
        </div>
      )}
      {error && <span className="field-error" id={`${id}-error`}>{error}</span>}
    </div>
  );
}
