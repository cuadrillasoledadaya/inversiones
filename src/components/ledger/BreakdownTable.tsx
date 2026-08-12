import type { PerIndexFinal } from '@/lib/simulation/types';
import { fmtEUR } from '@/lib/format';

interface BreakdownTableProps {
  readonly perIndex: ReadonlyArray<PerIndexFinal>;
}

export function BreakdownTable({ perIndex }: BreakdownTableProps) {
  return (
    <table
      className="w-full text-sm"
      role="table"
      aria-label="Desglose por índice"
    >
      <thead>
        <tr className="border-b border-[var(--border)]">
          <th className="pb-2 pr-2 text-left text-xs text-[var(--muted)]" role="columnheader">Índice</th>
          <th className="pb-2 pr-2 text-right text-xs text-[var(--muted)]" role="columnheader">Aportado</th>
          <th className="pb-2 text-right text-xs text-[var(--muted)]" role="columnheader">Nominal</th>
        </tr>
      </thead>
      <tbody>
        {perIndex.map((idx) => (
          <tr key={idx.id} className="border-b border-[var(--border)]">
            <td className="py-2 pr-2" role="cell">
              <div className="flex items-center gap-2">
                <span
                  data-color-swatch
                  className="inline-block h-3 w-3 shrink-0 rounded-sm"
                  style={{ backgroundColor: idx.color }}
                  aria-hidden="true"
                />
                <span className="text-[var(--fg)]">{idx.name}</span>
              </div>
            </td>
            <td className="py-2 pr-2 text-right font-mono text-[var(--muted)]" role="cell">
              {fmtEUR.format(idx.contributed)}
            </td>
            <td className="py-2 text-right font-mono text-[var(--fg)]" role="cell">
              {fmtEUR.format(idx.nominal)}
            </td>
          </tr>
        ))}
        {perIndex.length === 0 && (
          <tr>
            <td colSpan={3} className="py-4 text-center text-[var(--muted)]">
              Sin índices configurados
            </td>
          </tr>
        )}
      </tbody>
    </table>
  );
}
