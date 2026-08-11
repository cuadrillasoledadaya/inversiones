import { useScenarioStore } from '@/stores/scenario-store';

export function InflationGrid() {
  const inflation = useScenarioStore((s) => s.inflation);

  return (
    <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-card)] p-4">
      <h3 className="mb-3 font-display text-sm text-[var(--fg)]">Inflación estimada</h3>
      <div className="overflow-x-auto">
        <table className="w-full text-sm" role="table">
          <thead>
            <tr className="border-b border-[var(--border)]" role="row">
              <th className="pb-2 text-left text-xs text-[var(--muted)]" role="columnheader">Año</th>
              <th className="pb-2 text-right text-xs text-[var(--muted)]" role="columnheader">Tasa</th>
            </tr>
          </thead>
          <tbody>
            {inflation.map((row) => (
              <tr key={row.year} className="border-b border-[var(--border)]" role="row">
                <td className="py-1.5 font-mono text-[var(--fg)]" role="cell">
                  Año {row.year}
                </td>
                <td className={`py-1.5 text-right font-mono ${row.real ? 'text-[var(--teal)]' : 'text-[var(--fg)]'}`} role="cell">
                  {row.rate.toFixed(1)}%
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
