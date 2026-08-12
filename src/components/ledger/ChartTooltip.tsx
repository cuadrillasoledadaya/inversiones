import { fmtEUR } from '@/lib/format';

interface TooltipEntry {
  readonly dataKey?: string;
  readonly value?: number | string;
  readonly color?: string;
  readonly name?: string;
}

interface SimpleTooltipProps {
  readonly active?: boolean;
  readonly payload?: ReadonlyArray<TooltipEntry>;
  readonly label?: string | number;
}

export function ChartTooltip({ active, payload, label }: SimpleTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="rounded-md border border-[var(--border)] bg-[var(--bg-panel)] px-3 py-2 text-sm shadow-lg">
      <p className="mb-1 font-mono text-[var(--fg)]">Año {label}</p>
      {payload.map((entry, i) => (
        <p key={entry.dataKey ?? i} style={{ color: entry.color }}>
          {entry.dataKey}: {fmtEUR.format(Number(entry.value))}
        </p>
      ))}
    </div>
  );
}
