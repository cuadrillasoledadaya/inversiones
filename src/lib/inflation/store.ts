/**
 * Inflation store — CRUD over inflation series.
 *
 * This module re-exports the pure normalization functions from normalize.ts
 * and provides a thin convenience layer for store integration.
 */

export {
  syncInflation,
  updateInflationYear,
  applyAverageToEstimates,
  type MutableInflationRow,
} from './normalize';
