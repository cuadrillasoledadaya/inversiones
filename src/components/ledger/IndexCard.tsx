import { Trash2, Plus } from 'lucide-react';
import { IconButton } from '@/components/ui/IconButton';
import { PresetChip } from '@/components/ui/PresetChip';
import { PhaseRow } from './PhaseRow';
import { useScenarioStore } from '@/stores/scenario-store';
import { createPhaseId, type IndexId } from '@/lib/simulation/types';

const RATE_PRESETS = [
  { label: 'MSCI World', rate: 8 },
  { label: 'S&P 500', rate: 9 },
  { label: 'Emergentes', rate: 6 },
  { label: 'Nasdaq 100', rate: 11 },
] as const;

interface IndexCardProps {
  indexId: IndexId;
}

export function IndexCard({ indexId }: IndexCardProps) {
  const index = useScenarioStore((s) => s.indices.find((idx) => idx.id === indexId));
  const years = useScenarioStore((s) => s.years);
  const updateIndex = useScenarioStore((s) => s.updateIndex);
  const removeIndex = useScenarioStore((s) => s.removeIndex);
  const addPhase = useScenarioStore((s) => s.addPhase);

  if (!index) return null;

  const handleNameChange = (value: string) => updateIndex(indexId, { name: value });
  const handleInitialChange = (value: number) => updateIndex(indexId, { initial: value });
  const handleRateChange = (value: number) => updateIndex(indexId, { annualRate: value });

  const handleAddPhase = () => {
    addPhase(indexId, {
      id: createPhaseId(`ph-${Date.now()}`),
      from: 1,
      to: years,
      monthly: 200,
    });
  };

  return (
    <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-card)] p-4">
      <div className="mb-3 flex items-start justify-between">
        <div className="flex-1">
          <label className="sr-only" htmlFor={`index-name-${indexId}`}>Nombre del índice</label>
          <input
            id={`index-name-${indexId}`}
            type="text"
            value={index.name}
            onChange={(e) => handleNameChange(e.target.value)}
            className="w-full rounded-md border border-[var(--border-input)] bg-[var(--bg-input)] px-3 py-1.5 text-sm text-[var(--fg)]"
          />
        </div>
        <IconButton
          icon={<Trash2 size={14} />}
          label="Eliminar índice"
          onClick={() => removeIndex(indexId)}
          className="ml-2"
        />
      </div>

      <div className="mb-3 flex gap-3">
        <div className="flex-1">
          <label className="mb-1 block text-xs text-[var(--muted)]">Capital inicial (€)</label>
          <input
            type="number"
            value={index.initial}
            onChange={(e) => handleInitialChange(Number(e.target.value))}
            className="w-full rounded-md border border-[var(--border-input)] bg-[var(--bg-input)] px-3 py-1.5 font-mono text-sm text-[var(--fg)] [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
            aria-label="Capital inicial en euros"
          />
        </div>
        <div className="w-24">
          <label className="mb-1 block text-xs text-[var(--muted)]">Rentabilidad (%)</label>
          <input
            type="number"
            value={index.annualRate}
            onChange={(e) => handleRateChange(Number(e.target.value))}
            className="w-full rounded-md border border-[var(--border-input)] bg-[var(--bg-input)] px-3 py-1.5 font-mono text-sm text-[var(--fg)] [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
            aria-label="Rentabilidad anual en porcentaje"
          />
        </div>
      </div>

      <div className="mb-3 flex flex-wrap gap-1.5">
        {RATE_PRESETS.map((preset) => (
          <PresetChip
            key={preset.label}
            label={`${preset.label} ${preset.rate}%`}
            aria-label={`${preset.label} ${preset.rate}%`}
            onClick={() => handleRateChange(preset.rate)}
          />
        ))}
      </div>

      <div className="space-y-2">
        {index.phases.map((phase) => (
          <PhaseRow key={phase.id} indexId={indexId} phaseId={phase.id} />
        ))}
        <IconButton
          icon={<Plus size={14} />}
          label="Añadir fase"
          onClick={handleAddPhase}
          className="text-[var(--muted)] hover:text-[var(--fg)]"
        />
      </div>
    </div>
  );
}
