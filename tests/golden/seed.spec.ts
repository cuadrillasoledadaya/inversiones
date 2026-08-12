import { describe, it, expect } from 'vitest';
import { runEngine } from '@/lib/simulation/engine';
import { createIndexId, createPhaseId } from '@/lib/simulation/types';

const defaultSeed = {
  years: 20,
  indices: [
    {
      id: createIndexId('i1'),
      name: 'Vanguard Global Stock Index Fund EUR Acc',
      initial: 5000,
      annualRate: 8,
      phases: [{ id: createPhaseId('p1'), from: 1, to: 20, monthly: 200 }],
    },
    {
      id: createIndexId('i2'),
      name: 'Vanguard Emerging Markets Stock Index Fund EUR Acc',
      initial: 2000,
      annualRate: 6,
      phases: [{ id: createPhaseId('p2'), from: 1, to: 20, monthly: 200 }],
    },
  ],
  inflation: Array.from({ length: 20 }, (_, i) => ({ year: i + 1, rate: 2.8 })),
};

describe('engine: JSX default seed golden values', () => {
  it('totals match the canonical decimal.js snapshot', () => {
    const r = runEngine(defaultSeed);
    if (!r.ok) throw new Error(`expected ok, got ${r.error.reason}`);
    expect(r.result.totals.nominal).toBeCloseTo(234206.60, 2);
    expect(r.result.totals.real).toBeCloseTo(134814.57, 2);
    expect(r.result.totals.contributed).toBeCloseTo(103000.00, 2);
    expect(r.result.totals.gainReal).toBeCloseTo(75525.46, 2);
  });

  it('perIndexFinal preserves input order and matches snapshot', () => {
    const r = runEngine(defaultSeed);
    if (!r.ok) throw new Error(`expected ok, got ${r.error.reason}`);
    expect(r.result.perIndexFinal[0].nominal).toBeCloseTo(137104.60, 2);
    expect(r.result.perIndexFinal[0].contributed).toBeCloseTo(53000.00, 2);
    expect(r.result.perIndexFinal[1].nominal).toBeCloseTo(97102.00, 2);
    expect(r.result.perIndexFinal[1].contributed).toBeCloseTo(50000.00, 2);
  });

  it('yearly[19] equals totals and gainReal stays positive', () => {
    const r = runEngine(defaultSeed);
    if (!r.ok) throw new Error(`expected ok, got ${r.error.reason}`);
    expect(r.result.yearly[19].year).toBe(20);
    expect(r.result.yearly[19].nominal).toBeCloseTo(r.result.totals.nominal, 2);
    expect(r.result.yearly[19].real).toBeCloseTo(r.result.totals.real, 2);
    expect(r.result.yearly[19].contributed).toBeCloseTo(r.result.totals.contributed, 2);
    expect(r.result.yearly[19].gainReal).toBeCloseTo(r.result.totals.gainReal, 2);
    for (const row of r.result.yearly) {
      expect(row.real).toBeLessThanOrEqual(row.nominal + 0.005);
      expect(row.gainReal).toBeGreaterThan(0);
    }
  });
});
