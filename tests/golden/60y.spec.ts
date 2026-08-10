import { describe, it, expect } from 'vitest';
import { runEngine } from '@/lib/simulation/engine';
import { createIndexId, createPhaseId } from '@/lib/simulation/types';

describe('engine: 60y regression (non-NaN, monotonicity)', () => {
  it('60-year horizon produces non-NaN, monotonic-increasing nominal', () => {
    const r = runEngine({
      years: 60,
      indices: [
        {
          id: createIndexId('i1'),
          name: 'A',
          initial: 5000,
          annualRate: 8,
          phases: [{ id: createPhaseId('p1'), from: 1, to: 60, monthly: 200 }],
        },
      ],
      inflation: Array.from({ length: 60 }, (_, i) => ({ year: i + 1, rate: 2.8 })),
    });
    if (!r.ok) throw new Error(`expected ok, got ${r.error.reason}`);
    expect(r.result.yearly.length).toBe(60);
    for (let y = 0; y < r.result.yearly.length; y++) {
      expect(Number.isFinite(r.result.yearly[y].nominal)).toBe(true);
      expect(Number.isFinite(r.result.yearly[y].real)).toBe(true);
      expect(Number.isFinite(r.result.yearly[y].contributed)).toBe(true);
      expect(Number.isFinite(r.result.yearly[y].gainReal)).toBe(true);
    }
    // Monotonic increasing nominal (with positive rate + contributions)
    for (let y = 1; y < r.result.yearly.length; y++) {
      expect(r.result.yearly[y].nominal).toBeGreaterThanOrEqual(r.result.yearly[y - 1].nominal);
    }
  });
});
