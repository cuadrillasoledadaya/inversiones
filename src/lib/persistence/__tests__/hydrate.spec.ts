import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import 'fake-indexeddb/auto';
import { hydrateStores, _stopAutoSaveForTests } from '../hydrate';
import { useScenarioStore } from '@/stores/scenario-store';
import { useSyncStore } from '@/stores/sync-store';
import { db } from '@/lib/db/dexie';

describe('Hydration (Task 2.5)', () => {
  beforeEach(async () => {
    await db.scenarios.clear();
    await db.settings.clear();
    _stopAutoSaveForTests();
    // Reset stores
    useScenarioStore.setState({
      scenarioName: 'Mi Escenario',
      years: 20,
      indices: [],
      inflation: Array.from({ length: 20 }, (_, i) => ({ year: i + 1, rate: 2.8, real: false })),
      avgRateInput: 2.8,
    });
    useSyncStore.setState({
      status: 'idle',
      lastSyncAt: null,
      isConfigured: false,
    });
  });

  afterEach(() => {
    _stopAutoSaveForTests();
  });

  it('hydrates from an active scenario in Dexie', async () => {
    const payload = {
      scenarioName: 'Saved Scenario',
      years: 25,
      indices: [],
      inflation: Array.from({ length: 25 }, (_, i) => ({ year: i + 1, rate: 3.0, real: false })),
      avgRateInput: 3.0,
    };
    await db.scenarios.put({
      id: 's1',
      name: 'Saved Scenario',
      isActive: true,
      payload,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    await hydrateStores();

    const state = useScenarioStore.getState();
    expect(state.scenarioName).toBe('Saved Scenario');
    expect(state.years).toBe(25);
    expect(state.inflation).toHaveLength(25);
    expect(state.avgRateInput).toBe(3.0);
  });

  it('seeds default scenario when Dexie is empty', async () => {
    await hydrateStores();

    const state = useScenarioStore.getState();
    expect(state.years).toBe(20);
    expect(state.inflation).toHaveLength(20);
    // Default seed has 2 indices
    expect(state.indices).toHaveLength(2);
  });

  it('restores sync state from settings', async () => {
    await db.settings.put({ key: 'lastSyncAt', value: '2024-06-15T10:00:00Z' });
    await db.settings.put({ key: 'isConfigured', value: true });

    await hydrateStores();

    const sync = useSyncStore.getState();
    expect(sync.lastSyncAt).toBe('2024-06-15T10:00:00Z');
    expect(sync.isConfigured).toBe(true);
  });

  it('reads Dexie once at boot, not on every render', async () => {
    const spy = vi.spyOn(db.scenarios, 'toArray');
    await hydrateStores();
    expect(spy).toHaveBeenCalledTimes(1);
    spy.mockRestore();
  });
});
