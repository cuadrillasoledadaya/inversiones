import { useScenarioStore } from '@/stores/scenario-store';

export function ScenarioList() {
  const scenarioName = useScenarioStore((s) => s.scenarioName);
  const setScenarioName = useScenarioStore((s) => s.setScenarioName);

  return (
    <div className="mb-4">
      <label htmlFor="scenario-name" className="mb-1.5 block text-xs text-[var(--muted)]">
        Escenario
      </label>
      <input
        id="scenario-name"
        type="text"
        value={scenarioName}
        onChange={(e) => setScenarioName(e.target.value)}
        className="w-full rounded-md border border-[var(--border-input)] bg-[var(--bg-input)] px-3 py-2 text-sm text-[var(--fg)]"
        aria-label="Nombre del escenario"
      />
    </div>
  );
}
