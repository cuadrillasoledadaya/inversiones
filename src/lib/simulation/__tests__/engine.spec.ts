import { describe, it, expect, vi } from 'vitest';
import { runEngine, monthlyReturn, phaseForYear, cumInflationForYear } from '../engine';
import { createIndexId, createPhaseId } from '../types';

describe('engine: monthly compounding', () => {
  it('one index, one year, 8% rate, 200/mo, initial 0 → ~2407.34', () => {
    const r = runEngine({
      years: 1,
      indices: [
        {
          id: createIndexId('i1'),
          name: 'A',
          initial: 0,
          annualRate: 8,
          phases: [{ id: createPhaseId('p1'), from: 1, to: 1, monthly: 200 }],
        },
      ],
      inflation: [{ year: 1, rate: 0 }],
    });
    if (!r.ok) throw new Error(`expected ok, got ${r.error.reason}`);
    // FV of annuity: PMT * ((1+mr)^12 - 1) / mr
    const mr = Math.pow(1.08, 1 / 12) - 1;
    const expected = 200 * ((Math.pow(1 + mr, 12) - 1) / mr);
    expect(r.result.totals.nominal).toBeCloseTo(expected, 0);
    expect(r.result.totals.contributed).toBeCloseTo(200 * 12, 0);
  });

  it('one index with initial capital compounds correctly', () => {
    const r = runEngine({
      years: 1,
      indices: [
        {
          id: createIndexId('i1'),
          name: 'A',
          initial: 10000,
          annualRate: 12,
          phases: [{ id: createPhaseId('p1'), from: 1, to: 1, monthly: 0 }],
        },
      ],
      inflation: [{ year: 1, rate: 0 }],
    });
    if (!r.ok) throw new Error('expected ok');
    // 10000 * (1.12) = 11200
    expect(r.result.totals.nominal).toBeCloseTo(11200, 0);
    expect(r.result.totals.contributed).toBe(10000);
  });

  it('years=1 produces yearly.length === 1', () => {
    const r = runEngine({
      years: 1,
      indices: [],
      inflation: [{ year: 1, rate: 0 }],
    });
    if (!r.ok) throw new Error('expected ok');
    expect(r.result.yearly.length).toBe(1);
    expect(r.result.totals.year).toBe(1);
  });

  it('empty indices produces zero totals', () => {
    const r = runEngine({
      years: 5,
      indices: [],
      inflation: Array.from({ length: 5 }, (_, i) => ({ year: i + 1, rate: 2 })),
    });
    if (!r.ok) throw new Error('expected ok');
    expect(r.result.totals.nominal).toBe(0);
    expect(r.result.totals.real).toBe(0);
    expect(r.result.totals.contributed).toBe(0);
    expect(r.result.yearly.length).toBe(5);
    for (const row of r.result.yearly) {
      expect(row.nominal).toBe(0);
      expect(row.real).toBe(0);
      expect(row.contributed).toBe(0);
    }
  });
});

describe('engine: phase resolution', () => {
  it('multi-phase index resolves active phase per year', () => {
    const r = runEngine({
      years: 10,
      indices: [
        {
          id: createIndexId('i1'),
          name: 'A',
          initial: 0,
          annualRate: 0,
          phases: [
            { id: createPhaseId('p1'), from: 1, to: 3, monthly: 100 },
            { id: createPhaseId('p2'), from: 5, to: 10, monthly: 300 },
          ],
        },
      ],
      inflation: Array.from({ length: 10 }, (_, i) => ({ year: i + 1, rate: 0 })),
    });
    if (!r.ok) throw new Error('expected ok');
    // Year 1-3: 100/mo → 1200/yr. Year 4: gap → 0. Year 5-10: 300/mo → 3600/yr.
    // With 0% rate, no compounding, so contributed = balance.
    // contributed = 0 + 3*1200 + 0 + 6*3600 = 3600 + 21600 = 25200
    expect(r.result.totals.contributed).toBe(25200);
    expect(r.result.totals.nominal).toBe(25200);

    // Year 4 should have contributed = 3*1200 = 3600
    expect(r.result.yearly[3].contributed).toBe(3600);
    // Year 5 should have contributed = 3600 + 300*12 = 7200
    expect(r.result.yearly[4].contributed).toBe(7200);
  });

  it('phase with from > to contributes zero and logs warning', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const r = runEngine({
      years: 5,
      indices: [
        {
          id: createIndexId('i1'),
          name: 'A',
          initial: 1000,
          annualRate: 0,
          phases: [{ id: createPhaseId('p1'), from: 8, to: 4, monthly: 200 }],
        },
      ],
      inflation: Array.from({ length: 5 }, (_, i) => ({ year: i + 1, rate: 0 })),
    });
    if (!r.ok) throw new Error('expected ok');
    expect(r.result.totals.contributed).toBe(1000); // only initial, no phase contributions
    expect(r.result.totals.nominal).toBe(1000);
    expect(warnSpy).toHaveBeenCalled();
    warnSpy.mockRestore();
  });

  it('gap year contributes zero', () => {
    const r = runEngine({
      years: 10,
      indices: [
        {
          id: createIndexId('i1'),
          name: 'A',
          initial: 0,
          annualRate: 0,
          phases: [{ id: createPhaseId('p1'), from: 5, to: 10, monthly: 300 }],
        },
      ],
      inflation: Array.from({ length: 10 }, (_, i) => ({ year: i + 1, rate: 0 })),
    });
    if (!r.ok) throw new Error('expected ok');
    // Years 1-4: 0 contributed. Year 4 specifically.
    expect(r.result.yearly[3].contributed).toBe(0);
    // Year 5: 300*12 = 3600
    expect(r.result.yearly[4].contributed).toBe(3600);
  });
});

describe('engine: inflation and real value', () => {
  it('all zero inflation means real equals nominal', () => {
    const r = runEngine({
      years: 10,
      indices: [
        {
          id: createIndexId('i1'),
          name: 'A',
          initial: 5000,
          annualRate: 5,
          phases: [{ id: createPhaseId('p1'), from: 1, to: 10, monthly: 100 }],
        },
      ],
      inflation: Array.from({ length: 10 }, (_, i) => ({ year: i + 1, rate: 0 })),
    });
    if (!r.ok) throw new Error('expected ok');
    for (const row of r.result.yearly) {
      expect(row.real).toBeCloseTo(row.nominal, 4);
      expect(row.gainReal).toBeCloseTo(row.nominal - row.contributed, 4);
    }
  });

  it('2.8% inflation for 20y → real/nominal ratio ≈ 1/1.028^20 ≈ 0.5753', () => {
    const r = runEngine({
      years: 20,
      indices: [
        {
          id: createIndexId('i1'),
          name: 'A',
          initial: 10000,
          annualRate: 0, // no growth, so nominal stays 10000
          phases: [{ id: createPhaseId('p1'), from: 1, to: 20, monthly: 0 }],
        },
      ],
      inflation: Array.from({ length: 20 }, (_, i) => ({ year: i + 1, rate: 2.8 })),
    });
    if (!r.ok) throw new Error('expected ok');
    const ratio = r.result.totals.real / r.result.totals.nominal;
    const expectedRatio = 1 / Math.pow(1.028, 20);
    expect(ratio).toBeCloseTo(expectedRatio, 3);
  });
});

describe('engine: multiple indices aggregation', () => {
  it('sum of perIndexFinal.nominal equals totals.nominal', () => {
    const r = runEngine({
      years: 10,
      indices: [
        {
          id: createIndexId('i1'),
          name: 'A',
          initial: 5000,
          annualRate: 8,
          phases: [{ id: createPhaseId('p1'), from: 1, to: 10, monthly: 200 }],
        },
        {
          id: createIndexId('i2'),
          name: 'B',
          initial: 2000,
          annualRate: 6,
          phases: [{ id: createPhaseId('p2'), from: 1, to: 10, monthly: 100 }],
        },
      ],
      inflation: Array.from({ length: 10 }, (_, i) => ({ year: i + 1, rate: 2 })),
    });
    if (!r.ok) throw new Error('expected ok');
    const sumNominal = r.result.perIndexFinal.reduce((s, ix) => s + ix.nominal, 0);
    const sumContributed = r.result.perIndexFinal.reduce((s, ix) => s + ix.contributed, 0);
    expect(sumNominal).toBeCloseTo(r.result.totals.nominal, 0);
    expect(sumContributed).toBeCloseTo(r.result.totals.contributed, 0);
  });

  it('perIndexFinal preserves input order', () => {
    const r = runEngine({
      years: 5,
      indices: [
        { id: createIndexId('first'), name: 'First', initial: 100, annualRate: 5, phases: [{ id: createPhaseId('p1'), from: 1, to: 5, monthly: 0 }] },
        { id: createIndexId('second'), name: 'Second', initial: 200, annualRate: 3, phases: [{ id: createPhaseId('p2'), from: 1, to: 5, monthly: 0 }] },
      ],
      inflation: Array.from({ length: 5 }, (_, i) => ({ year: i + 1, rate: 1 })),
    });
    if (!r.ok) throw new Error('expected ok');
    expect(r.result.perIndexFinal[0].id).toBe(createIndexId('first'));
    expect(r.result.perIndexFinal[1].id).toBe(createIndexId('second'));
  });
});

describe('engine: EngineInputError typed rejections', () => {
  it('years=0 → years_out_of_range', () => {
    const r = runEngine({
      years: 0,
      indices: [],
      inflation: [],
    });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.error.reason).toBe('years_out_of_range');
    }
  });

  it('years=61 → years_out_of_range', () => {
    const r = runEngine({
      years: 61,
      indices: [],
      inflation: Array.from({ length: 61 }, (_, i) => ({ year: i + 1, rate: 2 })),
    });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.error.reason).toBe('years_out_of_range');
    }
  });

  it('inflation.length !== years → inflation_year_mismatch', () => {
    const r = runEngine({
      years: 20,
      indices: [],
      inflation: Array.from({ length: 10 }, (_, i) => ({ year: i + 1, rate: 2 })),
    });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.error.reason).toBe('inflation_year_mismatch');
    }
  });

  it('NaN initial → nan_input', () => {
    const r = runEngine({
      years: 1,
      indices: [
        { id: createIndexId('i1'), name: 'A', initial: NaN, annualRate: 8, phases: [] },
      ],
      inflation: [{ year: 1, rate: 0 }],
    });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.error.reason).toBe('nan_input');
    }
  });

  it('NaN annualRate → nan_input', () => {
    const r = runEngine({
      years: 1,
      indices: [
        { id: createIndexId('i1'), name: 'A', initial: 100, annualRate: NaN, phases: [] },
      ],
      inflation: [{ year: 1, rate: 0 }],
    });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.error.reason).toBe('nan_input');
    }
  });

  it('NaN phase monthly → nan_input', () => {
    const r = runEngine({
      years: 1,
      indices: [
        { id: createIndexId('i1'), name: 'A', initial: 100, annualRate: 5, phases: [{ id: createPhaseId('p1'), from: 1, to: 1, monthly: NaN }] },
      ],
      inflation: [{ year: 1, rate: 0 }],
    });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.error.reason).toBe('nan_input');
    }
  });

  it('overlapping phases → overlapping_phases', () => {
    const r = runEngine({
      years: 10,
      indices: [
        {
          id: createIndexId('i1'),
          name: 'A',
          initial: 0,
          annualRate: 5,
          phases: [
            { id: createPhaseId('p1'), from: 1, to: 5, monthly: 100 },
            { id: createPhaseId('p2'), from: 3, to: 8, monthly: 200 },
          ],
        },
      ],
      inflation: Array.from({ length: 10 }, (_, i) => ({ year: i + 1, rate: 2 })),
    });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.error.reason).toBe('overlapping_phases');
    }
  });

  // BLOCKER #1: invalid_inflation rate bounds
  it('inflation rate = -100 → invalid_inflation', () => {
    const r = runEngine({
      years: 1,
      indices: [{ id: createIndexId('i1'), name: 'A', initial: 100, annualRate: 5, phases: [] }],
      inflation: [{ year: 1, rate: -100 }],
    });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.reason).toBe('invalid_inflation');
  });

  it('inflation rate = -200 → invalid_inflation', () => {
    const r = runEngine({
      years: 1,
      indices: [{ id: createIndexId('i1'), name: 'A', initial: 100, annualRate: 5, phases: [] }],
      inflation: [{ year: 1, rate: -200 }],
    });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.reason).toBe('invalid_inflation');
  });

  it('annualRate = -50 → ok (boundary: -100 is rejected, -50 is not)', () => {
    const r = runEngine({
      years: 1,
      indices: [{ id: createIndexId('i1'), name: 'A', initial: 100, annualRate: -50, phases: [{ id: createPhaseId('p1'), from: 1, to: 1, monthly: 0 }] }],
      inflation: [{ year: 1, rate: 0 }],
    });
    expect(r.ok).toBe(true);
  });

  it('annualRate = -100 → invalid_inflation', () => {
    const r = runEngine({
      years: 1,
      indices: [{ id: createIndexId('i1'), name: 'A', initial: 100, annualRate: -100, phases: [] }],
      inflation: [{ year: 1, rate: 0 }],
    });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.reason).toBe('invalid_inflation');
  });

  // BLOCKER #2: overflow past Number.MAX_SAFE_INTEGER
  it('initial = 1e16 → overflow', () => {
    const r = runEngine({
      years: 1,
      indices: [{ id: createIndexId('i1'), name: 'A', initial: 1e16, annualRate: 5, phases: [] }],
      inflation: [{ year: 1, rate: 0 }],
    });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.reason).toBe('overflow');
  });

  it('initial = 1e13, 60y, 8% → ok (boundary: well below ceiling)', () => {
    const r = runEngine({
      years: 60,
      indices: [{ id: createIndexId('i1'), name: 'A', initial: 1e13, annualRate: 8, phases: [{ id: createPhaseId('p1'), from: 1, to: 60, monthly: 0 }] }],
      inflation: Array.from({ length: 60 }, (_, i) => ({ year: i + 1, rate: 2 })),
    });
    expect(r.ok).toBe(true);
  });

  it('initial = 1e15, 60y, 8% → overflow', () => {
    const r = runEngine({
      years: 60,
      indices: [{ id: createIndexId('i1'), name: 'A', initial: 1e15, annualRate: 8, phases: [{ id: createPhaseId('p1'), from: 1, to: 60, monthly: 0 }] }],
      inflation: Array.from({ length: 60 }, (_, i) => ({ year: i + 1, rate: 2 })),
    });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.reason).toBe('overflow');
  });

  it('engine NEVER throws — always returns EngineOutcome', () => {
    // Even with completely invalid input, should not throw
    expect(() =>
      runEngine({
        years: -5,
        indices: [],
        inflation: [],
      }),
    ).not.toThrow();

    expect(() =>
      runEngine({
        years: 1,
        indices: [
          { id: createIndexId('i1'), name: 'A', initial: NaN, annualRate: 8, phases: [] },
        ],
        inflation: [{ year: 1, rate: 0 }],
      }),
    ).not.toThrow();

    // BLOCKER #1: invalid_inflation should not throw
    expect(() =>
      runEngine({
        years: 1,
        indices: [{ id: createIndexId('i1'), name: 'A', initial: 100, annualRate: 5, phases: [] }],
        inflation: [{ year: 1, rate: -200 }],
      }),
    ).not.toThrow();

    // BLOCKER #2: overflow should not throw
    expect(() =>
      runEngine({
        years: 1,
        indices: [{ id: createIndexId('i1'), name: 'A', initial: 1e16, annualRate: 8, phases: [] }],
        inflation: [{ year: 1, rate: 0 }],
      }),
    ).not.toThrow();
  });
});

describe('engine: negative monthly (withdrawal)', () => {
  it('negative monthly is accepted with warning', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const r = runEngine({
      years: 2,
      indices: [
        {
          id: createIndexId('i1'),
          name: 'A',
          initial: 10000,
          annualRate: 5,
          phases: [{ id: createPhaseId('p1'), from: 1, to: 2, monthly: -50 }],
        },
      ],
      inflation: [{ year: 1, rate: 0 }, { year: 2, rate: 0 }],
    });
    if (!r.ok) throw new Error('expected ok');
    expect(warnSpy).toHaveBeenCalled();
    // Balance should be less than if monthly were 0
    warnSpy.mockRestore();
  });
});

describe('engine: pure helpers', () => {
  it('monthlyReturn(8%) ≈ 0.006434', () => {
    const mr = monthlyReturn(8);
    expect(mr.toNumber()).toBeCloseTo(0.006434, 5);
  });

  it('monthlyReturn(0%) = 0', () => {
    const mr = monthlyReturn(0);
    expect(mr.toNumber()).toBe(0);
  });

  it('phaseForYear finds active phase', () => {
    const phases = [
      { id: createPhaseId('p1'), from: 1, to: 5, monthly: 100 },
      { id: createPhaseId('p2'), from: 7, to: 10, monthly: 200 },
    ];
    expect(phaseForYear(phases, 3)?.id).toBe(createPhaseId('p1'));
    expect(phaseForYear(phases, 8)?.id).toBe(createPhaseId('p2'));
    expect(phaseForYear(phases, 6)).toBeNull();
    expect(phaseForYear(phases, 11)).toBeNull();
  });

  it('cumInflationForYear accumulates correctly', () => {
    const inflation = [
      { rate: 2 },
      { rate: 3 },
      { rate: 1 },
    ];
    const c1 = cumInflationForYear(inflation, 1);
    expect(c1.toNumber()).toBeCloseTo(1.02, 4);
    const c2 = cumInflationForYear(inflation, 2);
    expect(c2.toNumber()).toBeCloseTo(1.02 * 1.03, 4);
    const c3 = cumInflationForYear(inflation, 3);
    expect(c3.toNumber()).toBeCloseTo(1.02 * 1.03 * 1.01, 4);
  });

  it('cumInflationForYear with empty inflation returns 1', () => {
    const c = cumInflationForYear([], 0);
    expect(c.toNumber()).toBe(1);
  });

  it('cumInflationForYear treats missing/undefined rate as 0', () => {
    // Covers the `?? 0` fallback branch in cumInflationForYear.
    const inflation = [{ rate: 2 }, undefined as unknown as { rate: number }, { rate: 3 }];
    const c = cumInflationForYear(inflation, 3);
    expect(c.toNumber()).toBeCloseTo(1.02 * 1 * 1.03, 4);
  });
});
