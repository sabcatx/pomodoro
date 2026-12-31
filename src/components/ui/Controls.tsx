import type { ReactNode } from 'react';

export function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <h3
      className="mb-2 text-[11px] font-semibold uppercase tracking-[0.08em]"
      style={{ color: 'var(--fg-soft)' }}
    >
      {children}
    </h3>
  );
}

interface ToggleProps {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  testId?: string;
}

export function Toggle({ label, description, checked, onChange, disabled, testId }: ToggleProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      data-testid={testId}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg py-1.5 text-left transition hover:opacity-95 disabled:opacity-50"
    >
      <span className="min-w-0">
        <span className="block text-[13px] font-medium" style={{ color: 'var(--fg)' }}>
          {label}
        </span>
        {description && (
          <span className="block text-[11px] leading-snug" style={{ color: 'var(--fg-muted)' }}>
            {description}
          </span>
        )}
      </span>
      <span
        className="relative h-5 w-9 shrink-0 rounded-full transition-colors duration-150"
        style={{ background: checked ? 'var(--accent)' : 'var(--ring-track)' }}
      >
        <span
          className="absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform duration-150"
          style={{ left: 2, transform: checked ? 'translateX(16px)' : 'translateX(0)' }}
        />
      </span>
    </button>
  );
}

interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  format?: (v: number) => string;
  onChange: (v: number) => void;
}

export function Slider({ label, value, min, max, step = 1, format, onChange }: SliderProps) {
  return (
    <label className="block py-1">
      <div className="mb-1 flex items-center justify-between text-[12px]">
        <span style={{ color: 'var(--fg-muted)' }}>{label}</span>
        <span className="tabular font-medium" style={{ color: 'var(--fg)' }}>
          {format ? format(value) : value}
        </span>
      </div>
      <input
        type="range"
        className="pomo-range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </label>
  );
}

interface NumberFieldProps {
  label: string;
  value: number;
  min: number;
  max: number;
  unit?: string;
  onChange: (v: number) => void;
}

export function NumberField({ label, value, min, max, unit, onChange }: NumberFieldProps) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-[11px]" style={{ color: 'var(--fg-muted)' }}>
        {label}
      </span>
      <div className="relative flex items-center">
        <input
          type="number"
          min={min}
          max={max}
          value={value}
          onChange={(e) => {
            const n = Number(e.target.value);
            if (Number.isFinite(n)) onChange(Math.min(max, Math.max(min, Math.round(n))));
          }}
          className="tabular w-full rounded-lg border bg-transparent px-2.5 py-1.5 text-[13px] font-medium"
          style={{ borderColor: 'var(--border)', color: 'var(--fg)' }}
        />
        {unit && (
          <span
            className="pointer-events-none absolute right-2.5 text-[11px]"
            style={{ color: 'var(--fg-soft)' }}
          >
            {unit}
          </span>
        )}
      </div>
    </label>
  );
}
