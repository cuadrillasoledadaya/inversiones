import { describe, it, expect } from 'vitest';
import type { EngineInput, EngineOutcome, EngineResult } from '../types';
import { createIndexId, createPhaseId, createScenarioId } from '../types';

describe('EngineInput/EngineOutcome types', () => {
  it('compiles a minimal valid input', () => {
    const input: EngineInput = {
      years: 20,
      indices: [
        {
          id: createIndexId('i1'),
          name: 'Test Index',
          initial: 5000,
          annualRate: 8,
          phases: [{ id: createPhaseId('p1'), from: 1, to: 20, monthly: 200 }],
        },
      ],
      inflation: Array.from({ length: 20 }, (_, i) => ({ year: i + 1, rate: 2.8 })),
    };
    expect(input.years).toBe(20);
    expect(input.indices[0].phases[0].monthly).toBe(200);
  });

  it('produces EngineOutcome with correct shape on success', () => {
    // This test verifies the type shape compiles correctly.
    // Actual values come from engine tests.
    const outcome: EngineOutcome = {
      ok: true,
      result: {
        yearly: [
          { year: 1, nominal: 2400, real: 2400, contributed: 2400, gainReal: 0 },
        ],
        totals: { year: 1, nominal: 2400, real: 2400, contributed: 2400, gainReal: 0 },
        perIndexFinal: [
          { id: createIndexId('i1'), name: 'Test', color: '#D4AF37', nominal: 2400, contributed: 2400 },
        ],
      },
    };
    expect(outcome.ok).toBe(true);
    if (outcome.ok) {
      expect(outcome.result.yearly.length).toBe(1);
      expect(outcome.result.perIndexFinal.length).toBe(1);
    }
  });

  it('produces EngineOutcome with error shape on failure', () => {
    const outcome: EngineOutcome = {
      ok: false,
      error: { reason: 'years_out_of_range', message: 'years must be 1..60' },
    };
    expect(outcome.ok).toBe(false);
    if (!outcome.ok) {
      expect(outcome.error.reason).toBe('years_out_of_range');
    }
  });

  it('EngineResult is the success payload shape', () => {
    const result: EngineResult = {
      yearly: [{ year: 1, nominal: 100, real: 100, contributed: 100, gainReal: 0 }],
      totals: { year: 1, nominal: 100, real: 100, contributed: 100, gainReal: 0 },
      perIndexFinal: [{ id: createIndexId('i1'), name: 'A', color: '#fff', nominal: 100, contributed: 100 }],
    };
    expect(result.yearly[0].year).toBe(1);
    expect(result.totals.year).toBe(1);
    expect(result.perIndexFinal[0].nominal).toBe(100);
  });
});

describe('branded ID helpers', () => {
  it('createScenarioId returns a string tagged with the ScenarioId brand', () => {
    const id = createScenarioId('s1');
    expect(id).toBe('s1');
    expect(typeof id).toBe('string');
  });

  it('createIndexId returns a string tagged with the IndexId brand', () => {
    const id = createIndexId('i1');
    expect(id).toBe('i1');
    expect(typeof id).toBe('string');
  });

  it('createPhaseId returns a string tagged with the PhaseId brand', () => {
    const id = createPhaseId('p1');
    expect(id).toBe('p1');
    expect(typeof id).toBe('string');
  });
});
