// Branded IDs (zero-cost type tags) — Design D9
export type ScenarioId = string & { readonly __brand: 'ScenarioId' };
export type IndexId = string & { readonly __brand: 'IndexId' };
export type PhaseId = string & { readonly __brand: 'PhaseId' };

export const createScenarioId = (s: string): ScenarioId => s as ScenarioId;
export const createIndexId = (s: string): IndexId => s as IndexId;
export const createPhaseId = (s: string): PhaseId => s as PhaseId;

export interface Phase {
  readonly id: PhaseId;
  readonly from: number; // 1-based inclusive
  readonly to: number;   // 1-based inclusive
  readonly monthly: number; // EUR, can be 0 or negative (withdrawal)
}

export interface Index {
  readonly id: IndexId;
  readonly name: string;
  readonly color?: string;
  readonly initial: number; // EUR
  readonly annualRate: number; // percent, e.g. 8 means 8%
  readonly phases: ReadonlyArray<Phase>;
}

export interface InflationRow {
  readonly year: number; // 1-based
  readonly rate: number; // percent
}

export interface EngineInput {
  readonly years: number; // 1..60
  readonly indices: ReadonlyArray<Index>;
  readonly inflation: ReadonlyArray<InflationRow>;
}

export interface YearlyRow {
  readonly year: number;
  readonly nominal: number;
  readonly real: number;
  readonly contributed: number;
  readonly gainReal: number;
}

export interface PerIndexFinal {
  readonly id: IndexId;
  readonly name: string;
  readonly color?: string;
  readonly nominal: number;
  readonly contributed: number;
}

export interface EngineResult {
  readonly yearly: ReadonlyArray<YearlyRow>;
  readonly totals: YearlyRow;
  readonly perIndexFinal: ReadonlyArray<PerIndexFinal>;
}

export type EngineErrorReason =
  | 'years_out_of_range'
  | 'inflation_year_mismatch'
  | 'nan_input'
  | 'overlapping_phases'
  | 'invalid_inflation'
  | 'overflow';

export interface EngineInputError {
  readonly reason: EngineErrorReason;
  readonly field?: string;
  readonly indexId?: IndexId;
  readonly message: string;
}

export type EngineOutcome =
  | { readonly ok: true; readonly result: EngineResult }
  | { readonly ok: false; readonly error: EngineInputError };
