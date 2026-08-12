import { db } from '@/lib/db/dexie';
import { useScenarioStore, createDefaultScenario } from '@/stores/scenario-store';
import { useSyncStore } from '@/stores/sync-store';
import { deserializeScenario, serializeScenario } from './serializer';
import { startAutoSave, stopAutoSave } from './auto-save';

/**
 * Hydrate Zustand stores from Dexie on app boot.
 * If no active scenario exists, seeds the default scenario.
 * After hydration, starts the auto-save subscription for the active scenario.
 * Called once at app initialization — not on every render.
 *
 * Returns the cleanup function for the auto-save subscription so tests
 * (or hot-reload) can stop it explicitly. Production callers can ignore it.
 */
export async function hydrateStores(): Promise<() => void> {
  // Restore sync state from settings
  const lastSyncAt = await db.settings.get('lastSyncAt');
  if (lastSyncAt && typeof lastSyncAt.value === 'string') {
    useSyncStore.getState().setLastSyncAt(lastSyncAt.value);
  }

  const isConfigured = await db.settings.get('isConfigured');
  if (isConfigured && typeof isConfigured.value === 'boolean') {
    useSyncStore.getState().setConfigured(isConfigured.value);
  }

  // Restore active scenario
  const scenarios = await db.scenarios.toArray();
  const active = scenarios.find((s) => s.isActive);
  let activeId: string;

  if (active && active.payload) {
    const restored = deserializeScenario(active.payload as Record<string, unknown>);
    useScenarioStore.setState({
      scenarioName: restored.scenarioName,
      years: restored.years,
      indices: restored.indices,
      inflation: restored.inflation,
      avgRateInput: restored.avgRateInput,
    });
    activeId = active.id;
  } else {
    // Seed default scenario
    const seed = createDefaultScenario();
    useScenarioStore.setState({
      scenarioName: 'Mi Escenario',
      years: seed.years,
      indices: seed.indices,
      inflation: seed.inflation,
      avgRateInput: seed.avgRateInput,
    });

    // Persist the seed
    activeId = crypto.randomUUID();
    await db.scenarios.put({
      id: activeId,
      name: 'Mi Escenario',
      isActive: true,
      payload: serializeScenario({
        scenarioName: 'Mi Escenario',
        years: seed.years,
        indices: seed.indices,
        inflation: seed.inflation,
        avgRateInput: seed.avgRateInput,
      }) as unknown as Record<string, unknown>,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
  }

  // Start auto-save for the active scenario
  return startAutoSave(activeId);
}

/** Test helper: stop any active auto-save subscription. */
export function _stopAutoSaveForTests(): void {
  stopAutoSave();
}
