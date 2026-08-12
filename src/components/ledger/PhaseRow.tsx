import { Trash2 } from 'lucide-react';
import { IconButton } from '@/components/ui/IconButton';
import { useScenarioStore } from '@/stores/scenario-store';
import type { IndexId, PhaseId } from '@/lib/simulation/types';

interface PhaseRowProps {
  indexId: IndexId;
  phaseId: PhaseId;
}

export function PhaseRow({ indexId, phaseId }: PhaseRowProps) {
  const years = useScenarioStore((s) => s.years);
  const phase = useScenarioStore((s) =>
    s.indices.find((idx) => idx.id === indexId)?.phases.find((p) => p.id === phaseId),
  );
  const updateIndex = useScenarioStore((s) => s.updateIndex);
  const removePhase = useScenarioStore((s) => s.removePhase);

  if (!phase) return null;

  const updatePhaseField = <K extends 'from' | 'to' | 'monthly'>(field: K, value: number) => {
    const state = useScenarioStore.getState();
    const idx = state.indices.find((i) => i.id === indexId);
    if (!idx) return;
    updateIndex(indexId, {
      phases: idx.phases.map((p) => (p.id === phaseId ? { ...p, [field]: value } : p)),
    });
  };

  return (
    <div className="flex items-center gap-2">
      <label className="sr-only" htmlFor={`phase-from-${phaseId}`}>Desde</label>
      <input
        id={`phase-from-${phaseId}`}
        type="number"
        min={1}
        max={years}
        value={phase.from}
        onChange={(e) => updatePhaseField('from', Number(e.target.value))}
        className="w-16 rounded-md border border-[var(--border-input)] bg-[var(--bg-input)] px-2 py-1 font-mono text-sm text-[var(--fg)] [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        aria-label="Desde año"
      />
      <span className="text-xs text-[var(--muted)]">–</span>
      <label className="sr-only" htmlFor={`phase-to-${phaseId}`}>Hasta</label>
      <input
        id={`phase-to-${phaseId}`}
        type="number"
        min={1}
        max={years}
        value={phase.to}
        onChange={(e) => updatePhaseField('to', Number(e.target.value))}
        className="w-16 rounded-md border border-[var(--border-input)] bg-[var(--bg-input)] px-2 py-1 font-mono text-sm text-[var(--fg)] [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        aria-label="Hasta año"
      />
      <label className="sr-only" htmlFor={`phase-monthly-${phaseId}`}>Mensual</label>
      <input
        id={`phase-monthly-${phaseId}`}
        type="number"
        value={phase.monthly}
        onChange={(e) => updatePhaseField('monthly', Number(e.target.value))}
        className="w-24 rounded-md border border-[var(--border-input)] bg-[var(--bg-input)] px-2 py-1 font-mono text-sm text-[var(--fg)] [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        aria-label="Mensual en euros"
      />
      <IconButton
        icon={<Trash2 size={14} />}
        label="Eliminar fase"
        onClick={() => removePhase(indexId, phaseId)}
      />
    </div>
  );
}
