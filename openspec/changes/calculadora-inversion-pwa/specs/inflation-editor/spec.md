# inflation-editor — Spec

## Purpose

Per-year inflation series editor: a single average-rate input drives a year-by-year grid that the user can override individually. Any manually edited row is flagged `real: true`; "Apply average to non-real rows" replaces estimates with the latest average. The CRITICAL contract: `inflation.length === years` is enforced at every mutation — this fixes the silent zero-inflation bug present in the JSX.

## Requirements

### Requirement: Auto-extend inflation when years grows

The system SHALL extend the `inflation` array to match `years` whenever `years` increases, filling new rows with `avgRateInput` and `real: false`. When `years` decreases, the array is truncated.

#### Scenario: Years 20 → 25 appends 5 rows

- **GIVEN** `inflation` has 20 rows and `avgRateInput = 2.8`
- **WHEN** `years` changes to 25
- **THEN** `inflation.length === 25`
- **AND** the new rows carry `rate = 2.8`, `real = false`, `year` from 21 to 25

#### Scenario: Years 20 → 15 truncates

- **GIVEN** `inflation` has 20 rows
- **WHEN** `years` changes to 15
- **THEN** `inflation.length === 15` (rows 16–20 are dropped)

#### Scenario: Years unchanged is a no-op

- **GIVEN** `years === inflation.length`
- **WHEN** the store mutation handler runs
- **THEN** the array is returned unchanged (reference equality preserved)

### Requirement: Auto-extension uses avgRateInput, not zero

The system SHALL fill new rows with the current `avgRateInput`. It MUST NOT fill with `0`. This is the explicit fix for the JSX silent zero-inflation bug.

#### Scenario: Avg = 3.2 with years 20 → 25 fills rows at 3.2

- **GIVEN** `avgRateInput = 3.2`
- **WHEN** years grow from 20 to 25
- **THEN** each new row's `rate === 3.2` (not `0`)

### Requirement: Per-row override marks `real = true`

The system SHALL mark a row `real = true` when the user edits its rate, and render the year label in teal (`#4FB3A6`) with an input border of `#3E6E63`.

#### Scenario: Editing row 5 flags it as real

- **GIVEN** `inflation[4]` has `rate = 2.8`, `real = false`
- **WHEN** the user types `4.1` in row 5
- **THEN** `inflation[4].rate === 4.1`
- **AND** `inflation[4].real === true`
- **AND** the year label renders in teal

#### Scenario: Color-only signaling is augmented with an accessibility check

- **GIVEN** `inflation[4].real === true`
- **WHEN** the row renders
- **THEN** the input has `aria-pressed="true"` and a visually-hidden text "dato real"

### Requirement: Apply average to non-real rows

The system SHALL provide a button "Aplicar a años sin dato real" that overwrites every `real === false` row with the current `avgRateInput`, leaving `real === true` rows untouched.

#### Scenario: Mixed real/estimate rows after apply

- **GIVEN** `inflation` has real rows at years 3 and 7 with custom rates
- **WHEN** the user clicks the button
- **THEN** every non-real row picks up `avgRateInput`
- **AND** rows 3 and 7 are untouched

#### Scenario: All rows real: button is no-op

- **GIVEN** every row has `real === true`
- **WHEN** the user clicks the button
- **THEN** no row changes

### Requirement: Invariant — `inflation.length === years`

The system SHALL guarantee (via the store layer, before reaching the engine) that `inflation.length === years` at all times. The engine (`calculation-engine`) treats any mismatch as an error.

#### Scenario: Direct array mutation from outside the store is rejected at read

- **GIVEN** code mutates `inflation` without going through the store
- **WHEN** the ledger computes an analysis
- **THEN** the store runs a "fix-up" pass that re-extends or truncates the array
- **AND** the engine sees a consistent input

## Edge Cases

- **`avgRateInput = NaN`:** auto-extend uses `0` and surfaces a `aria-live` warning; engine still accepts the array.
- **Negative inflation rate (deflation):** allowed; store accepts.
- **Inflation > 100%:** allowed; UI may add a soft warning but does not block.
- **`years` reaches upper bound (60):** extension caps there.
- **First-load default:** `avgRateInput = 2.8`, inflation row rate = `2.8`, `real = false` for all rows.

## Out of Scope

- World Bank CPI fetch (per `openspec/config.yaml` out-of-scope).
- Per-quarter or per-month inflation.
- Linking the inflation series to a real-world dataset (manual only in v1).
- Drag-to-overwrite a range of years with the same rate.
- Visualization of the inflation curve (line chart) — only the grid is edited.
