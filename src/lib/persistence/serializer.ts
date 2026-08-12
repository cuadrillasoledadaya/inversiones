import type { Index } from '@/lib/simulation/types';
import type { MutableInflationRow } from '@/stores/scenario-store';

/** Fields on Index that are transient and should NOT be persisted */
const TRANSIENT_INDEX_FIELDS = new Set(['analyzing', 'analysis', 'analysisError']);

export interface SerializedScenario {
  scenarioName: string;
  years: number;
  indices: Index[];
  inflation: MutableInflationRow[];
  avgRateInput: number;
}

/** Strip transient fields from indices before persisting */
export function serializeScenario(state: SerializedScenario): SerializedScenario {
  return {
    ...state,
    indices: state.indices.map((idx) => {
      const clean: Record<string, unknown> = {};
      for (const key of Object.keys(idx)) {
        if (!TRANSIENT_INDEX_FIELDS.has(key)) {
          clean[key] = (idx as unknown as Record<string, unknown>)[key];
        }
      }
      return clean as unknown as Index;
    }),
  };
}

/** Deserialize a stored payload back into store-compatible shape */
export function deserializeScenario(payload: Record<string, unknown>): SerializedScenario {
  return {
    scenarioName: (payload.scenarioName as string) ?? 'Mi Escenario',
    years: (payload.years as number) ?? 20,
    indices: (payload.indices as Index[]) ?? [],
    inflation: (payload.inflation as MutableInflationRow[]) ?? [],
    avgRateInput: (payload.avgRateInput as number) ?? 2.8,
  };
}
