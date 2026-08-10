# calculation-engine — Spec

## Purpose

Pure calculation engine that turns a scenario (years + indices + phases + inflation) into a year-by-year projection of nominal value, real value (inflation-adjusted), cumulative contributions, and per-index final balances. Uses decimal.js at 20-digit precision throughout, rounding only at the display boundary. This engine has zero React, DOM, or IO dependencies and is the single source of truth for all numbers shown in the UI.

## Requirements

### Requirement: Monthly compounding per index

The system SHALL compound each index independently using `monthlyReturn = (1 + annual/100)^(1/12) - 1`, iterating year → month for the configured horizon.

#### Scenario: Default seed reproduces projected trajectory

- **GIVEN** an index with `initial = 5000`, `rate = 8%`, and one phase `[1, 20] monthly = 200`
- **WHEN** the engine runs for `years = 20`
- **THEN** `nominal` at year 20 equals the value computed from the locked-in golden test
- **AND** the per-month loop applies `(balance *= 1 + monthlyReturn; balance += monthly)` exactly once per month

#### Scenario: Years = 1 does not break the loop

- **GIVEN** any valid scenario with `years = 1`
- **WHEN** the engine runs
- **THEN** `yearly.length === 1` and `totals.year === 1`

#### Scenario: Empty indices array produces zero totals

- **GIVEN** a scenario with zero indices
- **WHEN** the engine runs
- **THEN** `totals.nominal === 0`, `totals.real === 0`, `totals.contributed === 0`
- **AND** `yearly.length === years` with `nominal === real === contributed === 0` for every row

### Requirement: Phase resolution per year

The system SHALL pick the active phase for year `y` as the first phase whose `from ≤ y ≤ to`; years with no matching phase contribute 0.

#### Scenario: Multi-phase index resolves to the active phase

- **GIVEN** an index with two phases: `[1, 10] monthly = 100` and `[11, 20] monthly = 300`
- **WHEN** the engine runs for `years = 20`
- **THEN** years 1–10 add €100/month and years 11–20 add €300/month
- **AND** `contributed` at year 20 equals `initial + (10 × 12 × 100) + (10 × 12 × 300)`

#### Scenario: Phase with `from > to` contributes zero

- **GIVEN** an index with one phase `{ from: 8, to: 4, monthly: 200 }`
- **WHEN** the engine runs
- **THEN** the engine logs a warning and treats the phase as zero-contribution across all years
- **AND** `contributed` equals `initial + 0`

#### Scenario: Overlapping phases trigger an engine error

- **GIVEN** an index with overlapping phases (e.g., `[1, 8]` and `[5, 12]`)
- **WHEN** the engine runs
- **THEN** the engine returns `{ ok: false, error: EngineInputError }` with reason `overlapping_phases`

### Requirement: Real-value adjustment via cumulative inflation

The system SHALL compute real value by dividing nominal by `cumInflation = ∏(1 + inflationRate_i)` accumulated year by year.

#### Scenario: All inflation zero means real equals nominal

- **GIVEN** any scenario with every `inflation[i].rate === 0`
- **WHEN** the engine runs
- **THEN** `real === nominal` for every row
- **AND** `gainReal === nominal - contributed`

#### Scenario: Inflation missing for last years throws

- **GIVEN** `years = 20` but `inflation.length === 18`
- **WHEN** the engine runs
- **THEN** the engine returns `{ ok: false, error: EngineInputError }` with reason `inflation_year_mismatch`
- **AND** the UI/store layer is responsible for auto-extending (see `inflation-editor`)

### Requirement: Numeric precision via decimal.js

The system SHALL perform all arithmetic through `decimal.js` at a working precision of at least 20 significant digits, converting to native `number` only at the engine output boundary.

#### Scenario: 60-year compounding stays within 0.5% of continuous-time formula

- **GIVEN** a single index with `initial = 0`, `rate = 8%`, `monthly = 200`, `years = 60`
- **WHEN** the engine runs
- **THEN** `|nominal − (2400 × (e^(0.08 × 60) − 1) / 0.08)| / nominal < 0.005`

#### Scenario: Display rounding does not feed back into calculation

- **GIVEN** any scenario
- **WHEN** the engine computes results
- **THEN** the displayed values go through a dedicated `toChartNumber()` / `fmtEUR()` helper at the boundary
- **AND** the helper never returns a value into the engine

### Requirement: Input validation

The system SHALL reject malformed inputs with a typed `EngineInputError` rather than producing `NaN`.

#### Scenario: NaN rate throws

- **GIVEN** an index with `rate = NaN`
- **WHEN** the engine runs
- **THEN** the engine returns `{ ok: false, error: { reason: "nan_input", field: "rate" } }`

#### Scenario: Negative monthly is accepted but logged

- **GIVEN** a phase with `monthly = -50`
- **WHEN** the engine runs
- **THEN** the engine proceeds, subtracts €50 each month, and emits a `console.warn`
- **AND** the result is the user's responsibility (debt-pay-down scenario)

### Requirement: Output shape

The system SHALL return `{ yearly: YearlyRow[], totals: YearlyRow (last year), perIndexFinal: PerIndexFinal[] }` where each `YearlyRow` exposes `{ year, nominal, real, contributed, gainReal }`.

#### Scenario: Default seed produces the documented output shape

- **GIVEN** the default seed scenario (2 indices, 20y, 2.8% inflation avg)
- **WHEN** the engine runs
- **THEN** `yearly.length === 20`, `totals.year === 20`
- **AND** `perIndexFinal.length === 2` with each entry having `{ id, name, color, nominal, contributed }`

## Edge Cases

- **Years out of range (`< 1`, `> 60`):** engine rejects with `years_out_of_range`.
- **Empty phases array:** treated as zero contribution; engine does not throw.
- **Inflation rate > 100%:** allowed (hyperinflation); UI may surface a warning.
- **Phase `from < 1`:** clamped to 1 at the engine boundary.
- **Phase `to > years`:** clamped to `years` at the engine boundary.
- **Same nanoid collision (engine assumption):** engine assumes unique IDs; store must guarantee uniqueness.

## Out of Scope

- Tax, fees, dividends, rebalancing — none are modeled in v1.
- Continuous-compounding benchmarks beyond the single 60y drift test.
- Per-index selection of compounding frequency (monthly is the only v1 cadence).
- Monte Carlo / probabilistic scenarios — deterministic engine only.
- Streaming/partial recomputation — engine runs whole-scenario synchronously.
