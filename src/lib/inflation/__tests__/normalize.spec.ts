import { describe, it, expect } from 'vitest';
import { syncInflation, updateInflationYear, applyAverageToEstimates, type MutableInflationRow } from '../normalize';

function makeRows(n: number, rate: number): MutableInflationRow[] {
  return Array.from({ length: n }, (_, i) => ({ year: i + 1, rate, real: false }));
}

describe('Inflation normalize (Task 2.6 — CRITICAL BUG FIX)', () => {
  describe('syncInflation', () => {
    it('extends with avgRateInput when years grows (THE FIX)', () => {
      const inflation = makeRows(20, 2.8);
      const result = syncInflation(inflation, 25, 3.2);
      expect(result).toHaveLength(25);
      // New rows (21-25) must use avgRateInput, NOT 0
      for (let i = 20; i < 25; i++) {
        expect(result[i].rate).toBe(3.2);
        expect(result[i].real).toBe(false);
        expect(result[i].year).toBe(i + 1);
      }
    });

    it('truncates when years shrinks', () => {
      const inflation = makeRows(20, 2.8);
      const result = syncInflation(inflation, 15, 2.8);
      expect(result).toHaveLength(15);
      // Should NOT have any rows beyond year 15
      expect(result.every((r) => r.year <= 15)).toBe(true);
    });

    it('returns same reference when years unchanged (no-op)', () => {
      const inflation = makeRows(20, 2.8);
      const result = syncInflation(inflation, 20, 2.8);
      expect(result).toBe(inflation);
    });

    it('preserves real=true rows when extending', () => {
      const inflation = makeRows(20, 2.8);
      inflation[5] = { ...inflation[5], rate: 5.0, real: true };
      const result = syncInflation(inflation, 25, 3.0);
      expect(result[5].real).toBe(true);
      expect(result[5].rate).toBe(5.0);
    });

    it('preserves real=true rows when truncating', () => {
      const inflation = makeRows(20, 2.8);
      inflation[5] = { ...inflation[5], rate: 5.0, real: true };
      const result = syncInflation(inflation, 10, 2.8);
      expect(result[5].real).toBe(true);
      expect(result[5].rate).toBe(5.0);
    });

    it('invariant: result.length === n always', () => {
      for (const n of [1, 5, 10, 30, 60]) {
        const inflation = makeRows(20, 2.8);
        const result = syncInflation(inflation, n, 3.0);
        expect(result).toHaveLength(n);
      }
    });
  });

  describe('updateInflationYear', () => {
    it('updates rate and sets real=true', () => {
      const inflation = makeRows(20, 2.8);
      const result = updateInflationYear(inflation, 3, 4.5);
      expect(result[3].rate).toBe(4.5);
      expect(result[3].real).toBe(true);
      // Other rows unchanged
      expect(result[0].rate).toBe(2.8);
      expect(result[0].real).toBe(false);
    });
  });

  describe('applyAverageToEstimates', () => {
    it('fills non-real rows with avgRateInput', () => {
      const inflation: MutableInflationRow[] = [
        { year: 1, rate: 2.8, real: false },
        { year: 2, rate: 5.0, real: true },
        { year: 3, rate: 2.8, real: false },
      ];
      const result = applyAverageToEstimates(inflation, 3.5);
      expect(result[0].rate).toBe(3.5);
      expect(result[0].real).toBe(false);
      expect(result[1].rate).toBe(5.0); // real, untouched
      expect(result[1].real).toBe(true);
      expect(result[2].rate).toBe(3.5);
      expect(result[2].real).toBe(false);
    });

    it('is a no-op when all rows are real', () => {
      const inflation: MutableInflationRow[] = [
        { year: 1, rate: 2.8, real: true },
        { year: 2, rate: 5.0, real: true },
      ];
      const result = applyAverageToEstimates(inflation, 3.5);
      expect(result[0].rate).toBe(2.8);
      expect(result[1].rate).toBe(5.0);
    });
  });
});
