# results-visualization — Spec

## Purpose

Right column (`<section>`) that renders the engine output: hero cards (nominal + real), a ComposedChart with three series (Nominal area + Real line + Aportado dashed line + Nominal line), the per-index final breakdown, and the year-by-year detail table. All numbers are formatted as EUR with `Intl.NumberFormat('es-ES', { maximumFractionDigits: 0 })` to match the JSX.

## Requirements

### Requirement: Hero cards render nominal and real

The system SHALL render two hero cards side-by-side at ≥ 780px viewport (stacked below). Nominal uses gold (`#D4AF37`); Real uses teal (`#4FB3A6`).

#### Scenario: Nominal card shows contributed and nominal gain

- **GIVEN** `totals.nominal = N`, `totals.contributed = C`
- **WHEN** the hero card renders
- **THEN** the title reads "Valor nominal final" with sub-text `Aportado: <fmtEUR(C)> · Ganancia: <fmtEUR(N − C)>`

#### Scenario: Real card shows inflation erosion

- **GIVEN** `totals.nominal = N`, `totals.real = R`
- **WHEN** the hero card renders
- **THEN** the title reads "Valor real (poder adquisitivo hoy)" with sub-text `Erosión por inflación: <fmtEUR(N − R)>`

#### Scenario: Hero numbers expose aria-live="polite"

- **GIVEN** a screen reader is active
- **WHEN** the engine recomputes
- **THEN** the hero numbers announce the new total without stealing focus
- **AND** the role is `status`

### Requirement: ComposedChart with three/three-and-a-half series

The system SHALL render a Recharts `ComposedChart` with: gradient-filled `Area` for Nominal, dashed `Line` for Aportado (`#6B7684`), solid `Line` for Real (`#4FB3A6`), solid `Line` for Nominal (`#D4AF37`).

#### Scenario: Gradient stop colors and opacities match the JSX

- **GIVEN** the chart renders
- **WHEN** the gradient `<defs>` is defined
- **THEN** stop 0% is `stopColor: #D4AF37`, `stopOpacity: 0.12`
- **AND** stop 100% is `stopColor: #4FB3A6`, `stopOpacity: 0.02`

#### Scenario: X-axis labels every `Math.max(0, Math.floor(years/8))` ticks

- **GIVEN** `years = 20`
- **WHEN** the X-axis renders
- **THEN** `interval === 2` (every 2nd tick)
- **AND** tick font is IBM Plex Mono 11px fill `#6B7684`

#### Scenario: Y-axis tick format abbreviates thousands

- **GIVEN** any tick value `v`
- **WHEN** the Y-axis formats it
- **THEN** the label is `${Math.round(v / 1000)}k`

### Requirement: Per-index breakdown

The system SHALL render one row per index showing the index color swatch, name, contributed amount (label color), and nominal amount (gold).

#### Scenario: Index color swatch matches the card border-left

- **GIVEN** an index with `color = "#B98AC9"`
- **WHEN** the breakdown row renders
- **THEN** the 8×8 swatch square uses the same `#B98AC9`

### Requirement: Year-by-year detail table

The system SHALL render a sticky-header table with columns Año, Aportado, Nominal (gold), Real (teal), Ganancia real (teal if ≥ 0, red `#C9576B` if < 0).

#### Scenario: Sticky header color and font

- **GIVEN** the table renders
- **WHEN** the `<thead>` is rendered
- **THEN** `position: sticky; top: 0; background: #171E24`
- **AND** cell text is uppercase Inter 11px `#6B7684`

#### Scenario: Hover row highlight

- **GIVEN** the user hovers any `<tr>`
- **WHEN** CSS applies
- **THEN** `background: #181F26` on the row's `<td>` cells

### Requirement: Tooltip mirrors the JSX tooltip styling

The system SHALL render a custom `<ChartTooltip>` with year label + per-series rows using `fmtEUR`.

#### Scenario: Tooltip row maps Recharts payload to fmtEUR values

- **GIVEN** a payload `[ { dataKey: "Nominal", value: 12345, color: "#D4AF37" } ]`
- **WHEN** `<ChartTooltip>` renders
- **THEN** the row shows the dataKey text in the series color and the value formatted by `fmtEUR`

### Requirement: All EUR values use es-ES formatting

The system SHALL format every monetary value via `fmtEUR = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(Math.round(n || 0))`.

#### Scenario: Format rejects NaN gracefully

- **GIVEN** a value of `NaN`
- **WHEN** `fmtEUR` is called
- **THEN** the result is the formatted `0` (no throw)

## Edge Cases

- **`years === 1`:** chart must not break; only one X-axis tick renders.
- **All-zero totals (empty indices):** hero cards show `0 €` without throwing.
- **Recharts `ResponsiveContainer` SSR:** the chart mounts with `next/dynamic({ ssr: false })` to avoid hydration mismatch.
- **Chart height fixed at 280px:** matches JSX; do not auto-scale.
- **`Math.round` for display only:** engine output stays in `number`; rounding belongs to the chart-data helper.

## Out of Scope

- Per-index hero cards (one big card per index) — defer to v2.
- Logarithmic Y-axis toggle — defer to v2.
- Hover-to-show-rate overlay — defer to v2.
- Currency switcher (always EUR in v1).
- Animation on update (Recharts default animation remains; we don't add new ones).
