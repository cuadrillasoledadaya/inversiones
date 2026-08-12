import type { EngineResult } from '@/lib/simulation/types';
import { fmtEUR } from '@/lib/format';

interface HeroCardsProps {
  readonly result: EngineResult;
}

export function HeroCards({ result }: HeroCardsProps) {
  const { totals } = result;

  return (
    <div
      className="flex flex-wrap gap-4"
      aria-live="polite"
      aria-atomic="true"
    >
      {/* Nominal card */}
      <div
        role="region"
        aria-label="Valor nominal"
        className="flex-1 min-w-[240px] rounded-lg border border-[var(--gold)]/30 bg-[var(--bg-panel)] p-5"
      >
        <p className="mb-1 text-xs uppercase tracking-wide text-[var(--muted)]">
          Valor nominal
        </p>
        <p className="font-mono text-2xl font-semibold text-[var(--gold)]">
          {fmtEUR.format(totals.nominal)}
        </p>
      </div>

      {/* Real card */}
      <div
        role="region"
        aria-label="Valor real"
        className="flex-1 min-w-[240px] rounded-lg border border-[var(--teal)]/30 bg-[var(--bg-panel)] p-5"
      >
        <p className="mb-1 text-xs uppercase tracking-wide text-[var(--muted)]">
          Valor real (ajustado)
        </p>
        <p className="font-mono text-2xl font-semibold text-[var(--teal)]">
          {fmtEUR.format(totals.real)}
        </p>
      </div>
    </div>
  );
}
