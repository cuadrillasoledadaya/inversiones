import { describe, it, expect, beforeEach } from 'vitest';
import { useScenarioStore, createDefaultScenario } from '../scenario-store';
import { createIndexId, createPhaseId } from '@/lib/simulation/types';

describe('Scenario store (Task 2.2)', () => {
  beforeEach(() => {
    // Reset store to empty state before each test
    useScenarioStore.setState({
      scenarioName: 'Mi Escenario',
      years: 20,
      indices: [],
      inflation: Array.from({ length: 20 }, (_, i) => ({ year: i + 1, rate: 2.8, real: false })),
      avgRateInput: 2.8,
    });
  });

  it('has default state with empty indices', () => {
    const state = useScenarioStore.getState();
    expect(state.years).toBe(20);
    expect(state.indices).toEqual([]);
    expect(state.inflation).toHaveLength(20);
    expect(state.avgRateInput).toBe(2.8);
  });

  it('creates a default scenario seed', () => {
    const seed = createDefaultScenario();
    expect(seed.years).toBe(20);
    expect(seed.indices).toHaveLength(2);
    expect(seed.inflation).toHaveLength(20);
    expect(seed.inflation[0].rate).toBe(2.8);
  });

  it('setYears updates years', () => {
    useScenarioStore.getState().setYears(30);
    expect(useScenarioStore.getState().years).toBe(30);
  });

  it('setAvgRateInput updates avgRateInput', () => {
    useScenarioStore.getState().setAvgRateInput(3.2);
    expect(useScenarioStore.getState().avgRateInput).toBe(3.2);
  });

  it('addIndex appends an index', () => {
    useScenarioStore.getState().addIndex({
      id: createIndexId('i1'),
      name: 'Test Index',
      initial: 1000,
      annualRate: 7,
      phases: [],
    });
    expect(useScenarioStore.getState().indices).toHaveLength(1);
  });

  it('removeIndex removes an index by id', () => {
    const s = useScenarioStore.getState();
    s.addIndex({ id: createIndexId('i1'), name: 'A', initial: 1000, annualRate: 7, phases: [] });
    s.addIndex({ id: createIndexId('i2'), name: 'B', initial: 2000, annualRate: 6, phases: [] });
    s.removeIndex('i1');
    expect(useScenarioStore.getState().indices).toHaveLength(1);
    expect(useScenarioStore.getState().indices[0].id).toBe('i2');
  });

  it('updateIndex updates an index by id', () => {
    const s = useScenarioStore.getState();
    s.addIndex({ id: createIndexId('i1'), name: 'Original', initial: 1000, annualRate: 7, phases: [] });
    s.updateIndex('i1', { name: 'Updated', annualRate: 9 });
    const idx = useScenarioStore.getState().indices[0];
    expect(idx.name).toBe('Updated');
    expect(idx.annualRate).toBe(9);
    expect(idx.initial).toBe(1000);
  });

  it('addPhase adds a phase to an index', () => {
    const s = useScenarioStore.getState();
    s.addIndex({ id: createIndexId('i1'), name: 'Test', initial: 1000, annualRate: 7, phases: [] });
    s.addPhase('i1', { id: createPhaseId('p1'), from: 1, to: 10, monthly: 200 });
    const idx = useScenarioStore.getState().indices[0];
    expect(idx.phases).toHaveLength(1);
    expect(idx.phases[0].monthly).toBe(200);
  });

  it('removePhase removes a phase from an index', () => {
    const s = useScenarioStore.getState();
    s.addIndex({
      id: createIndexId('i1'),
      name: 'Test',
      initial: 1000,
      annualRate: 7,
      phases: [
        { id: createPhaseId('p1'), from: 1, to: 10, monthly: 200 },
        { id: createPhaseId('p2'), from: 15, to: 20, monthly: 300 },
      ],
    });
    s.removePhase('i1', 'p1');
    const idx = useScenarioStore.getState().indices[0];
    expect(idx.phases).toHaveLength(1);
    expect(idx.phases[0].id).toBe('p2');
  });

  it('updateInflationYear updates a specific year rate and marks real', () => {
    useScenarioStore.getState().updateInflationYear(0, 4.1);
    const state = useScenarioStore.getState();
    expect(state.inflation[0].rate).toBe(4.1);
    expect(state.inflation[0].real).toBe(true);
  });

  it('syncInflation extends with avgRateInput when years grows', () => {
    const s = useScenarioStore.getState();
    s.setYears(20);
    s.setAvgRateInput(3.2);
    s.syncInflation(25);
    const state = useScenarioStore.getState();
    expect(state.inflation).toHaveLength(25);
    for (let i = 20; i < 25; i++) {
      expect(state.inflation[i].rate).toBe(3.2);
      expect(state.inflation[i].real).toBe(false);
    }
  });

  it('syncInflation truncates when years shrinks', () => {
    useScenarioStore.getState().setYears(20);
    useScenarioStore.getState().syncInflation(15);
    expect(useScenarioStore.getState().inflation).toHaveLength(15);
  });

  it('syncInflation is a no-op when years unchanged', () => {
    useScenarioStore.getState().setYears(20);
    const before = useScenarioStore.getState().inflation;
    useScenarioStore.getState().syncInflation(20);
    const after = useScenarioStore.getState().inflation;
    expect(after).toBe(before);
  });

  it('applyAverageToEstimates fills non-real rows with avgRateInput', () => {
    const s = useScenarioStore.getState();
    s.setYears(5);
    s.setAvgRateInput(3.0);
    s.updateInflationYear(1, 5.0); // year 2 is real
    s.applyAverageToEstimates();
    const state = useScenarioStore.getState();
    // Year 1 (idx 0): was estimate, now 3.0
    expect(state.inflation[0].rate).toBe(3.0);
    expect(state.inflation[0].real).toBe(false);
    // Year 2 (idx 1): was real, stays 5.0
    expect(state.inflation[1].rate).toBe(5.0);
    expect(state.inflation[1].real).toBe(true);
  });

  it('scenario name is stored', () => {
    useScenarioStore.getState().setScenarioName('My Portfolio');
    expect(useScenarioStore.getState().scenarioName).toBe('My Portfolio');
  });

  describe('setYears validation (review F1)', () => {
    it('clamps negative years to 1', () => {
      useScenarioStore.getState().setYears(-5);
      expect(useScenarioStore.getState().years).toBe(1);
    });

    it('clamps zero to 1', () => {
      useScenarioStore.getState().setYears(0);
      expect(useScenarioStore.getState().years).toBe(1);
    });

    it('clamps years above 60 to 60', () => {
      useScenarioStore.getState().setYears(999);
      expect(useScenarioStore.getState().years).toBe(60);
    });

    it('floors fractional years', () => {
      useScenarioStore.getState().setYears(12.7);
      expect(useScenarioStore.getState().years).toBe(12);
    });

    it('replaces NaN with 1', () => {
      useScenarioStore.getState().setYears(Number.NaN);
      expect(useScenarioStore.getState().years).toBe(1);
    });

    it('keeps inflation.length synced after clamp', () => {
      useScenarioStore.getState().setYears(-5);
      expect(useScenarioStore.getState().inflation).toHaveLength(1);
    });
  });
});
