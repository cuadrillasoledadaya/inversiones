import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import type { Index, Phase } from '@/lib/simulation/types';
import { createIndexId, createPhaseId } from '@/lib/simulation/types';
import { syncInflation, updateInflationYear, applyAverageToEstimates } from '@/lib/inflation/normalize';
import type { MutableInflationRow } from '@/lib/inflation/normalize';

// Re-export for consumers
export type { MutableInflationRow };

export interface ScenarioState {
  scenarioName: string;
  years: number;
  indices: Index[];
  inflation: MutableInflationRow[];
  avgRateInput: number;

  // Actions
  setScenarioName: (name: string) => void;
  setYears: (n: number) => void;
  setAvgRateInput: (rate: number) => void;
  syncInflation: (n: number) => void;
  addIndex: (index: Index) => void;
  removeIndex: (id: string) => void;
  updateIndex: (id: string, patch: Partial<Index>) => void;
  addPhase: (indexId: string, phase: Phase) => void;
  removePhase: (indexId: string, phaseId: string) => void;
  updateInflationYear: (idx: number, rate: number) => void;
  applyAverageToEstimates: () => void;
}

const INDEX_COLORS = ['#D4AF37', '#4FB3A6', '#C9576B', '#8A959E', '#EDEAE3', '#6B7684'];

const MIN_HORIZON_YEARS = 1;
const MAX_HORIZON_YEARS = 60;

function clampYears(n: number): number {
  if (!Number.isFinite(n)) return MIN_HORIZON_YEARS;
  return Math.min(MAX_HORIZON_YEARS, Math.max(MIN_HORIZON_YEARS, Math.floor(n)));
}

function makeDefaultInflation(years: number, rate: number): MutableInflationRow[] {
  return Array.from({ length: years }, (_, i) => ({ year: i + 1, rate, real: false }));
}

export function createDefaultScenario(): {
  years: number;
  indices: Index[];
  inflation: MutableInflationRow[];
  avgRateInput: number;
} {
  return {
    years: 20,
    indices: [
      {
        id: createIndexId('idx-global'),
        name: 'Vanguard Global Stock Index Fund EUR Acc',
        color: INDEX_COLORS[0],
        initial: 5000,
        annualRate: 8,
        phases: [
          { id: createPhaseId('ph-1'), from: 1, to: 20, monthly: 200 },
        ],
      },
      {
        id: createIndexId('idx-em'),
        name: 'Vanguard Emerging Markets Stock Index Fund EUR Acc',
        color: INDEX_COLORS[1],
        initial: 2000,
        annualRate: 6,
        phases: [
          { id: createPhaseId('ph-2'), from: 1, to: 20, monthly: 200 },
        ],
      },
    ],
    inflation: makeDefaultInflation(20, 2.8),
    avgRateInput: 2.8,
  };
}

export const useScenarioStore = create<ScenarioState>()(
  subscribeWithSelector((set, get) => ({
    scenarioName: 'Mi Escenario',
    years: 20,
    indices: [],
    inflation: makeDefaultInflation(20, 2.8),
    avgRateInput: 2.8,

    setScenarioName: (name: string) => set({ scenarioName: name }),

    setYears: (n: number) => {
      const clamped = clampYears(n);
      set({ years: clamped });
      get().syncInflation(clamped);
    },

    setAvgRateInput: (rate: number) => set({ avgRateInput: rate }),

    syncInflation: (n: number) => {
      const { inflation, avgRateInput } = get();
      const next = syncInflation(inflation, n, avgRateInput);
      if (next !== inflation) {
        set({ inflation: next });
      }
    },

    addIndex: (index: Index) =>
      set((state) => ({
        indices: [
          ...state.indices,
          { ...index, color: index.color ?? INDEX_COLORS[state.indices.length % INDEX_COLORS.length] },
        ],
      })),

    removeIndex: (id: string) =>
      set((state) => ({
        indices: state.indices.filter((idx) => idx.id !== id),
      })),

    updateIndex: (id: string, patch: Partial<Index>) =>
      set((state) => ({
        indices: state.indices.map((idx) =>
          idx.id === id ? { ...idx, ...patch } : idx,
        ),
      })),

    addPhase: (indexId: string, phase: Phase) =>
      set((state) => ({
        indices: state.indices.map((idx) =>
          idx.id === indexId
            ? { ...idx, phases: [...idx.phases, phase] }
            : idx,
        ),
      })),

    removePhase: (indexId: string, phaseId: string) =>
      set((state) => ({
        indices: state.indices.map((idx) =>
          idx.id === indexId
            ? { ...idx, phases: idx.phases.filter((p) => p.id !== phaseId) }
            : idx,
        ),
      })),

    updateInflationYear: (idx: number, rate: number) =>
      set((state) => ({
        inflation: updateInflationYear(state.inflation, idx, rate),
      })),

    applyAverageToEstimates: () =>
      set((state) => ({
        inflation: applyAverageToEstimates(state.inflation, state.avgRateInput),
      })),
  })),
);
