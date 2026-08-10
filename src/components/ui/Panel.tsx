import { type ReactNode } from 'react';

export function Panel({ title, children, icon }: { title: string; icon?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-lg border border-[var(--border)] bg-[var(--bg-panel)] p-5">
      <h2 className="mb-3.5 flex items-center gap-2 font-display text-[15.5px] font-medium text-[var(--fg)]">
        {icon}
        {title}
      </h2>
      {children}
    </section>
  );
}
