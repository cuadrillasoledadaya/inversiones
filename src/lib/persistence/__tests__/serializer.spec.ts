import { describe, it, expect } from 'vitest';
import { serializeScenario, deserializeScenario } from '../serializer';
import type { Index, Phase } from '@/lib/simulation/types';
import { createIndexId, createPhaseId } from '@/lib/simulation/types';

describe('Persistence serializer (Task 2.5)', () => {
  it('serializes a scenario state to a plain object', () => {
    const state = {
      scenarioName: 'Test',
      years: 20,
      indices: [
        {
          id: createIndexId('i1'),
          name: 'Vanguard',
          initial: 5000,
          annualRate: 8,
          phases: [
            { id: createPhaseId('p1'), from: 1, to: 20, monthly: 200 },
          ],
        },
      ],
      inflation: Array.from({ length: 20 }, (_, i) => ({ year: i + 1, rate: 2.8, real: false })),
      avgRateInput: 2.8,
    };
    const serialized = serializeScenario(state);
    expect(serialized.scenarioName).toBe('Test');
    expect(serialized.years).toBe(20);
    expect(serialized.indices).toHaveLength(1);
    expect(serialized.inflation).toHaveLength(20);
  });

  it('deserializes back to store-compatible shape', () => {
    const payload = {
      scenarioName: 'Restored',
      years: 15,
      indices: [
        {
          id: 'i1',
          name: 'Test',
          initial: 1000,
          annualRate: 7,
          phases: [{ id: 'p1', from: 1, to: 10, monthly: 100 }],
        },
      ],
      inflation: [{ year: 1, rate: 3.0, real: false }],
      avgRateInput: 3.0,
    };
    const restored = deserializeScenario(payload);
    expect(restored.scenarioName).toBe('Restored');
    expect(restored.years).toBe(15);
    expect(restored.indices[0].name).toBe('Test');
    expect(restored.inflation[0].rate).toBe(3.0);
  });

  it('excludes transient fields from serialized indices', () => {
    const indexWithTransient = {
      id: createIndexId('i1'),
      name: 'Test',
      initial: 1000,
      annualRate: 7,
      phases: [] as Phase[],
      analyzing: true,
      analysis: 'some text',
      analysisError: null,
    };
    const state = {
      scenarioName: 'Test',
      years: 10,
      indices: [indexWithTransient as unknown as Index],
      inflation: [],
      avgRateInput: 2.8,
    };
    const serialized = serializeScenario(state);
    // Transient fields should not appear in the serialized payload
    expect((serialized.indices[0] as unknown as Record<string, unknown>).analyzing).toBeUndefined();
    expect((serialized.indices[0] as unknown as Record<string, unknown>).analysis).toBeUndefined();
    expect((serialized.indices[0] as unknown as Record<string, unknown>).analysisError).toBeUndefined();
  });
});
