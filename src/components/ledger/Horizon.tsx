import { useScenarioStore } from '@/stores/scenario-store';

export function Horizon() {
  const years = useScenarioStore((s) => s.years);
  const setYears = useScenarioStore((s) => s.setYears);

  return (
    <div className="mb-4">
      <label htmlFor="horizon-years" className="mb-1.5 block text-xs text-[var(--muted)]">
        Horizonte (años)
      </label>
      <input
        id="horizon-years"
        type="number"
        min={1}
        max={60}
        value={years}
        onChange={(e) => setYears(Number(e.target.value))}
        className="w-full rounded-md border border-[var(--border-input)] bg-[var(--bg-input)] px-3 py-2 font-mono text-[var(--fg)] [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        aria-label="Horizonte en años"
      />
    </div>
  );
}
