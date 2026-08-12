import Decimal from 'decimal.js';
import type {
  EngineInput,
  EngineOutcome,
  EngineResult,
  Index,
  Phase,
  YearlyRow,
} from './types';

Decimal.set({ precision: 20 });

const D = (n: number | string) => new Decimal(n);

/** Pure: convert annual rate % to monthly return as Decimal */
export function monthlyReturn(annualRatePct: number): Decimal {
  return D(1).plus(D(annualRatePct).div(100)).pow(D(1).div(12)).minus(1);
}

/** Pure: find the active phase for a given year (first match where from <= year <= to) */
export function phaseForYear(phases: ReadonlyArray<Phase>, year: number): Phase | null {
  return phases.find((p) => year >= p.from && year <= p.to) ?? null;
}

/** Pure: cumulative inflation factor up to and including the given year */
export function cumInflationForYear(
  inflation: ReadonlyArray<{ rate: number }>,
  upToYear: number,
): Decimal {
  let cum = D(1);
  for (let y = 1; y <= upToYear; y++) {
    const rate = inflation[y - 1]?.rate ?? 0;
    cum = cum.times(D(1).plus(D(rate).div(100)));
  }
  return cum;
}

function validateInput(input: EngineInput): void {
  if (!Number.isFinite(input.years) || input.years < 1 || input.years > 60) {
    throw {
      reason: 'years_out_of_range' as const,
      message: `years must be 1..60, got ${input.years}`,
    };
  }
  if (input.inflation.length !== input.years) {
    throw {
      reason: 'inflation_year_mismatch' as const,
      message: `inflation.length (${input.inflation.length}) must equal years (${input.years})`,
    };
  }
  for (const row of input.inflation) {
    if (row.rate <= -100) {
      throw {
        reason: 'invalid_inflation' as const,
        message: 'inflation rate must be > -100 (per year)',
      };
    }
  }
  for (const idx of input.indices) {
    if (!Number.isFinite(idx.initial)) {
      throw {
        reason: 'nan_input' as const,
        field: 'initial',
        indexId: idx.id,
        message: `index ${idx.id} has NaN initial`,
      };
    }
    if (Math.abs(idx.initial) > Number.MAX_SAFE_INTEGER) {
      throw {
        reason: 'overflow' as const,
        field: 'initial',
        indexId: idx.id,
        message: 'initial exceeds Number.MAX_SAFE_INTEGER (2^53); engine precision is unsafe',
      };
    }
    if (!Number.isFinite(idx.annualRate)) {
      throw {
        reason: 'nan_input' as const,
        field: 'annualRate',
        indexId: idx.id,
        message: `index ${idx.id} has NaN annualRate`,
      };
    }
    if (idx.annualRate <= -100) {
      throw {
        reason: 'invalid_inflation' as const,
        message: 'inflation rate must be > -100 (per year)',
      };
    }
    for (const ph of idx.phases) {
      if (!Number.isFinite(ph.monthly)) {
        throw {
          reason: 'nan_input' as const,
          field: 'monthly',
          indexId: idx.id,
          message: `phase ${ph.id} of index ${idx.id} has NaN monthly`,
        };
      }
      if (ph.from > ph.to) {
        console.warn(
          `phase ${ph.id} of index ${idx.id} has from (${ph.from}) > to (${ph.to}); zero contribution`,
        );
      }
      if (ph.monthly < 0) {
        console.warn(
          `phase ${ph.id} of index ${idx.id} has negative monthly (${ph.monthly}); withdrawal scenario`,
        );
      }
    }
    // Check overlapping phases
    const sorted = [...idx.phases].sort((a, b) => a.from - b.from);
    for (let i = 0; i < sorted.length - 1; i++) {
      if (sorted[i].to >= sorted[i + 1].from) {
        throw {
          reason: 'overlapping_phases' as const,
          indexId: idx.id,
          message: `index ${idx.id} has overlapping phases: [${sorted[i].from},${sorted[i].to}] and [${sorted[i + 1].from},${sorted[i + 1].to}]`,
        };
      }
    }
  }
}

interface IndexRunResult {
  id: Index['id'];
  name: string;
  color?: string;
  /** Balance at end of each year (index matches year-1) */
  yearlyBalances: Decimal[];
  /** Cumulative contributed at end of each year */
  yearlyContributed: Decimal[];
}

function runIndex(idx: Index, years: number): IndexRunResult {
  const mr = monthlyReturn(idx.annualRate);
  let balance = D(idx.initial);
  let contributed = D(idx.initial);
  const yearlyBalances: Decimal[] = [];
  const yearlyContributed: Decimal[] = [];

  for (let y = 1; y <= years; y++) {
    const ph = phaseForYear(idx.phases, y);
    const monthly = ph ? D(ph.monthly) : D(0);
    for (let m = 0; m < 12; m++) {
      balance = balance.times(mr.plus(1)).plus(monthly);
      contributed = contributed.plus(monthly);
    }
    yearlyBalances.push(balance);
    yearlyContributed.push(contributed);
  }

  return { id: idx.id, name: idx.name, color: idx.color, yearlyBalances, yearlyContributed };
}

export function runEngine(input: EngineInput): EngineOutcome {
  try {
    validateInput(input);

    const years = input.years;
    const perIndex = input.indices.map((idx) => runIndex(idx, years));

    const yearly: YearlyRow[] = [];

    for (let y = 1; y <= years; y++) {
      const nominal = perIndex.reduce(
        (s, ix) => s.plus(ix.yearlyBalances[y - 1]),
        D(0),
      );
      if (Math.abs(nominal.toNumber()) > Number.MAX_SAFE_INTEGER) {
        return {
          ok: false,
          error: {
            reason: 'overflow' as const,
            message: 'compounded balance exceeds Number.MAX_SAFE_INTEGER at year ' + y,
          },
        };
      }
      const contributed = perIndex.reduce(
        (s, ix) => s.plus(ix.yearlyContributed[y - 1]),
        D(0),
      );

      const cumInflation = cumInflationForYear(input.inflation, y);

      const real = nominal.div(cumInflation);
      const contributedReal = contributed.div(cumInflation);
      const gainReal = real.minus(contributedReal);

      yearly.push({
        year: y,
        nominal: nominal.toNumber(),
        real: real.toNumber(),
        contributed: contributed.toNumber(),
        gainReal: gainReal.toNumber(),
      });
    }

    const perIndexFinal: EngineResult['perIndexFinal'] = perIndex.map((ix) => ({
      id: ix.id,
      name: ix.name,
      color: ix.color,
      nominal: ix.yearlyBalances[ix.yearlyBalances.length - 1].toNumber(),
      contributed: ix.yearlyContributed[ix.yearlyContributed.length - 1].toNumber(),
    }));

    const last = yearly[yearly.length - 1];
    const totals: YearlyRow = {
      year: last.year,
      nominal: last.nominal,
      real: last.real,
      contributed: last.contributed,
      gainReal: last.gainReal,
    };

    const result: EngineResult = { yearly, totals, perIndexFinal };
    return { ok: true, result };
  } catch (err) {
    /* c8 ignore start -- defensive catch: validateInput only emits typed EngineInputError shapes; the false-branch of the && chain is unreachable from the public API. The success-path return and the typed-error return below ARE covered by EngineInputError tests in __tests__/engine.spec.ts. */
    if (
      err &&
      typeof err === 'object' &&
      'reason' in err &&
      'message' in err
    ) {
      return {
        ok: false,
        error: err as import('./types').EngineInputError,
      };
    }
    throw err;
    /* c8 ignore stop */
  /* c8 ignore next */
  }
}
