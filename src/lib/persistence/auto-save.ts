import { db } from '@/lib/db/dexie';
import { useScenarioStore, type ScenarioState } from '@/stores/scenario-store';
import { serializeScenario } from './serializer';

/**
 * Auto-save: subscribe to the scenario store and persist changes to Dexie
 * with a debounce window.
 *
 * - Why debounce: keystroke-by-keystroke writes would thrash IndexedDB.
 *   400ms catches the last change after the user pauses typing.
 * - Why scoped to the active scenario: hydration reads ONE active scenario;
 *   auto-save writes back to the SAME row.
 *
 * Call once at boot from `hydrateStores()`. Returns a cleanup function.
 */
const DEBOUNCE_MS = 400;

type PersistedSlice = Pick<ScenarioState, 'scenarioName' | 'years' | 'indices' | 'inflation' | 'avgRateInput'>;

let currentCleanup: (() => void) | null = null;

export function startAutoSave(activeScenarioId: string): () => void {
  stopAutoSave();

  let timer: ReturnType<typeof setTimeout> | null = null;

  const flush = async (slice: PersistedSlice): Promise<void> => {
    try {
      await db.scenarios.update(activeScenarioId, {
        payload: serializeScenario({
          scenarioName: slice.scenarioName,
          years: slice.years,
          indices: slice.indices,
          inflation: slice.inflation,
          avgRateInput: slice.avgRateInput,
        }) as unknown as Record<string, unknown>,
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      // Don't crash the UI on persistence failure; surface for debugging.
      console.error('[auto-save] persist failed:', err);
    }
  };

  const selector = (s: ScenarioState): PersistedSlice => ({
    scenarioName: s.scenarioName,
    years: s.years,
    indices: s.indices,
    inflation: s.inflation,
    avgRateInput: s.avgRateInput,
  });

  const unsubscribe = useScenarioStore.subscribe(selector, (slice) => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      void flush(slice);
    }, DEBOUNCE_MS);
  });

  currentCleanup = () => {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    unsubscribe();
    currentCleanup = null;
  };

  return currentCleanup;
}

export function stopAutoSave(): void {
  if (currentCleanup) {
    currentCleanup();
  }
}
