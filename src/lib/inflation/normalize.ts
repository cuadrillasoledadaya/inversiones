/**
 * Inflation normalization utilities.
 *
 * CRITICAL: These functions enforce the invariant `inflation.length === years`
 * at the store layer, preventing the silent zero-inflation bug from the JSX
 * reference where extending years filled new rows with `undefined` (→ NaN cumInflation).
 */

export interface MutableInflationRow {
  year: number;
  rate: number;
  real: boolean;
}

/**
 * Sync the inflation array to match the target year count.
 *
 * - If target > current: APPEND new rows filled with `avgRateInput` (NOT 0).
 * - If target < current: TRUNCATE the tail.
 * - If target === current: return the same reference (no-op).
 *
 * This is THE FIX for the JSX bug where shrinking then re-growing years
 * would fill new rows with 0 instead of avgRateInput.
 */
export function syncInflation(
  inflation: MutableInflationRow[],
  targetYears: number,
  avgRateInput: number,
): MutableInflationRow[] {
  const len = inflation.length;

  if (targetYears === len) return inflation; // no-op, reference preserved

  if (targetYears < len) {
    // Truncate: drop rows beyond targetYears
    return inflation.slice(0, targetYears);
  }

  // Extend: append new rows with avgRateInput (THE FIX)
  const extended = [...inflation];
  for (let y = len + 1; y <= targetYears; y++) {
    extended.push({ year: y, rate: avgRateInput, real: false });
  }
  return extended;
}

/**
 * Update a specific year's inflation rate and mark it as real.
 */
export function updateInflationYear(
  inflation: MutableInflationRow[],
  index: number,
  rate: number,
): MutableInflationRow[] {
  return inflation.map((row, i) =>
    i === index ? { ...row, rate, real: true } : row,
  );
}

/**
 * Fill all non-real rows with the average rate input.
 * Real rows (manually edited) are left untouched.
 */
export function applyAverageToEstimates(
  inflation: MutableInflationRow[],
  avgRateInput: number,
): MutableInflationRow[] {
  return inflation.map((row) =>
    row.real ? row : { ...row, rate: avgRateInput },
  );
}
