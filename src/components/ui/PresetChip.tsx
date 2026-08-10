import { type ButtonHTMLAttributes } from 'react';

type PresetChipProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string;
};

export function PresetChip({ label, className = '', ...rest }: PresetChipProps) {
  return (
    <button
      type="button"
      className={`inline-flex items-center gap-1 rounded-full border border-[var(--border-input)] bg-[#1B2229] px-2 py-1 font-mono text-[11px] text-[var(--muted)] transition-colors hover:border-[var(--gold-focus)] hover:text-[var(--gold-focus)] ${className}`}
      {...rest}
    >
      {label}
    </button>
  );
}
