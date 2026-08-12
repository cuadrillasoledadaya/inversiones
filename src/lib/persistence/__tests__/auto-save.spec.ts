import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import 'fake-indexeddb/auto';
import { startAutoSave, stopAutoSave } from '../auto-save';
import { hydrateStores, _stopAutoSaveForTests } from '../hydrate';
import { useScenarioStore } from '@/stores/scenario-store';
import { db } from '@/lib/db/dexie';

describe('Auto-save (review F2 — debounced persistence)', () => {
  beforeEach(async () => {
    await db.scenarios.clear();
    await db.settings.clear();
    _stopAutoSaveForTests();
    useScenarioStore.setState({
      scenarioName: 'Mi Escenario',
      years: 20,
      indices: [],
      inflation: Array.from({ length: 20 }, (_, i) => ({ year: i + 1, rate: 2.8, real: false })),
      avgRateInput: 2.8,
    });
  });

  afterEach(() => {
    stopAutoSave();
  });

  it('does not persist within the debounce window', async () => {
    const stop = startAutoSave('test-1');
    const spy = vi.spyOn(db.scenarios, 'update');

    useScenarioStore.getState().setAvgRateInput(3.5);
    expect(spy).not.toHaveBeenCalled();

    stop();
  });

  it('persists after the debounce window elapses', async () => {
    vi.useFakeTimers();
    try {
      const stop = startAutoSave('test-2');
      const spy = vi.spyOn(db.scenarios, 'update').mockResolvedValue(1);

      useScenarioStore.getState().setAvgRateInput(3.5);

      await vi.advanceTimersByTimeAsync(500);

      expect(spy).toHaveBeenCalledTimes(1);
      const [id, patch] = spy.mock.calls[0] as [string, { payload: Record<string, unknown>; updatedAt: string }];
      expect(id).toBe('test-2');
      expect((patch.payload as { avgRateInput: number }).avgRateInput).toBe(3.5);
      expect(typeof patch.updatedAt).toBe('string');

      stop();
    } finally {
      vi.useRealTimers();
    }
  });

  it('coalesces multiple rapid changes into one write', async () => {
    vi.useFakeTimers();
    try {
      const stop = startAutoSave('test-3');
      const spy = vi.spyOn(db.scenarios, 'update').mockResolvedValue(1);

      useScenarioStore.getState().setAvgRateInput(3.0);
      await vi.advanceTimersByTimeAsync(100);
      useScenarioStore.getState().setAvgRateInput(3.2);
      await vi.advanceTimersByTimeAsync(100);
      useScenarioStore.getState().setAvgRateInput(3.5);
      await vi.advanceTimersByTimeAsync(500);

      expect(spy).toHaveBeenCalledTimes(1);
      const [, patch] = spy.mock.calls[0] as [string, { payload: Record<string, unknown> }];
      expect((patch.payload as { avgRateInput: number }).avgRateInput).toBe(3.5);

      stop();
    } finally {
      vi.useRealTimers();
    }
  });

  it('stopAutoSave cancels pending writes', async () => {
    vi.useFakeTimers();
    try {
      startAutoSave('test-4');
      const spy = vi.spyOn(db.scenarios, 'update').mockResolvedValue(1);

      useScenarioStore.getState().setAvgRateInput(3.5);
      stopAutoSave();
      await vi.advanceTimersByTimeAsync(500);

      expect(spy).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it('hydrateStores starts auto-save for the active scenario', async () => {
    // Run hydrateStores with real timers first — Dexie uses real timers internally.
    const cleanup = await hydrateStores();
    expect(typeof cleanup).toBe('function');

    vi.useFakeTimers();
    try {
      const spy = vi.spyOn(db.scenarios, 'update').mockResolvedValue(1);

      useScenarioStore.getState().setAvgRateInput(4.0);
      await vi.advanceTimersByTimeAsync(500);

      expect(spy).toHaveBeenCalled();
    } finally {
      cleanup();
      vi.useRealTimers();
    }
  });
});
