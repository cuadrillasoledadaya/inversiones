import { type ReactNode } from 'react';

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="mb-2.5">
      <label className="mb-1.5 block text-xs text-[var(--muted)]">{label}</label>
      {children}
    </div>
  );
}
