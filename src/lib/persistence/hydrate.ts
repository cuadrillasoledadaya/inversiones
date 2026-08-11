import { db } from '@/lib/db/dexie';
import { useScenarioStore, createDefaultScenario } from '@/stores/scenario-store';
import { useSyncStore } from '@/stores/sync-store';
import { deserializeScenario, serializeScenario } from './serializer';

/**
 * Hydrate Zustand stores from Dexie on app boot.
 * If no active scenario exists, seeds the default scenario.
 * Called once at app initialization — not on every render.
 */
export async function hydrateStores(): Promise<void> {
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

  if (active && active.payload) {
    const restored = deserializeScenario(active.payload as Record<string, unknown>);
    useScenarioStore.setState({
      scenarioName: restored.scenarioName,
      years: restored.years,
      indices: restored.indices,
      inflation: restored.inflation,
      avgRateInput: restored.avgRateInput,
    });
  } else {
    // Seed default scenario
    const seed = createDefaultScenario();
    useScenarioStore.setState({
      scenarioName: seed.years === 20 ? 'Mi Escenario' : 'Mi Escenario',
      years: seed.years,
      indices: seed.indices,
      inflation: seed.inflation,
      avgRateInput: seed.avgRateInput,
    });

    // Persist the seed
    await db.scenarios.put({
      id: crypto.randomUUID(),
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
}
