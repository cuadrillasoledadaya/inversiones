import { useScenarioStore } from '@/stores/scenario-store';

export function InflationGrid() {
  const inflation = useScenarioStore((s) => s.inflation);
  const avgRateInput = useScenarioStore((s) => s.avgRateInput);
  const updateInflationYear = useScenarioStore((s) => s.updateInflationYear);
  const setAvgRateInput = useScenarioStore((s) => s.setAvgRateInput);
  const applyAverage = useScenarioStore((s) => s.applyAverageToEstimates);

  return (
    <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-card)] p-4">
      <h3 className="mb-3 font-display text-sm text-[var(--fg)]">Inflación estimada</h3>

      {/* Average rate input + apply button */}
      <div className="mb-3 flex items-center gap-2">
        <label htmlFor="avg-inflation-rate" className="text-xs text-[var(--muted)]">
          Tasa promedio
        </label>
        <input
          id="avg-inflation-rate"
          type="number"
          min={-100}
          max={100}
          step={0.1}
          value={avgRateInput}
          aria-label="Tasa promedio"
          className="w-20 rounded-md border border-[var(--border-input)] bg-[var(--bg-input)] px-2 py-1 font-mono text-[var(--fg)] [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
          onChange={(e) => {
            const val = Number(e.target.value);
            if (Number.isFinite(val)) {
              setAvgRateInput(val);
            }
          }}
        />
        <button
          type="button"
          className="rounded-md bg-[var(--gold)] px-3 py-1 text-xs font-medium text-[var(--bg-page)] hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--gold-focus)]"
          onClick={() => applyAverage()}
        >
          Aplicar a años sin dato real
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm" role="table">
          <thead>
            <tr className="border-b border-[var(--border)]" role="row">
              <th className="pb-2 text-left text-xs text-[var(--muted)]" role="columnheader">Año</th>
              <th className="pb-2 text-right text-xs text-[var(--muted)]" role="columnheader">Tasa</th>
            </tr>
          </thead>
          <tbody>
            {inflation.map((row, idx) => (
              <tr key={row.year} className="border-b border-[var(--border)]" role="row">
                <td className="py-1.5 font-mono text-[var(--fg)]" role="cell">
                  Año {row.year}
                </td>
                <td className="py-1.5 text-right" role="cell">
                  <input
                    type="number"
                    min={-100}
                    max={100}
                    step={0.1}
                    value={row.rate}
                    aria-label={`Año ${row.year}`}
                    className={`w-20 rounded-md border border-[var(--border-input)] bg-[var(--bg-input)] px-2 py-1 font-mono text-right [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none ${row.real ? 'text-[var(--teal)]' : 'text-[var(--fg)]'}`}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (Number.isFinite(val)) {
                        updateInflationYear(idx, val);
                      }
                    }}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
