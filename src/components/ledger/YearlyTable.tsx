import type { YearlyRow } from '@/lib/simulation/types';
import { fmtEUR } from '@/lib/format';

interface YearlyTableProps {
  readonly yearly: ReadonlyArray<YearlyRow>;
}

export function YearlyTable({ yearly }: YearlyTableProps) {
  return (
    <div
      data-scroll-container
      className="overflow-y-auto rounded-lg border border-[var(--border)]"
      style={{ maxHeight: 320 }}
    >
      <table
        className="w-full text-sm"
        role="table"
        aria-label="Evolución anual"
      >
        <thead className="bg-[var(--bg-panel)]" style={{ position: 'sticky', top: 0, zIndex: 1 }}>
          <tr className="border-b border-[var(--border)]">
            <th className="px-3 py-2 text-left text-xs text-[var(--muted)]" role="columnheader">Año</th>
            <th className="px-3 py-2 text-right text-xs text-[var(--muted)]" role="columnheader">Aportado</th>
            <th className="px-3 py-2 text-right text-xs text-[var(--muted)]" role="columnheader">Nominal</th>
            <th className="px-3 py-2 text-right text-xs text-[var(--muted)]" role="columnheader">Real</th>
            <th className="px-3 py-2 text-right text-xs text-[var(--muted)]" role="columnheader">Ganancia real</th>
          </tr>
        </thead>
        <tbody>
          {yearly.map((row) => (
            <tr key={row.year} className="border-b border-[var(--border)]">
              <td className="px-3 py-1.5 font-mono text-[var(--fg)]" role="cell">
                {row.year}
              </td>
              <td className="px-3 py-1.5 text-right font-mono text-[var(--muted)]" role="cell">
                {fmtEUR.format(row.contributed)}
              </td>
              <td className="px-3 py-1.5 text-right font-mono text-[var(--gold)]" role="cell">
                {fmtEUR.format(row.nominal)}
              </td>
              <td className="px-3 py-1.5 text-right font-mono text-[var(--teal)]" role="cell">
                {fmtEUR.format(row.real)}
              </td>
              <td className="px-3 py-1.5 text-right font-mono text-[var(--teal)]" role="cell">
                {fmtEUR.format(row.gainReal)}
              </td>
            </tr>
          ))}
          {yearly.length === 0 && (
            <tr>
              <td colSpan={5} className="py-6 text-center text-[var(--muted)]">
                Sin datos — configura un escenario para ver la proyección
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
