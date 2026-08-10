# ledger-ui — Spec

## Purpose

Left sidebar (`<aside>`) of the calculator containing the horizon input, the list of indices (each with name, capital, rate, phase rows, fund-lookup action), the inflation panel anchor, and the multi-scenario entry point. The layout, copy, colors, and interactions are migrated 1:1 from `calculadora-inversion.jsx` and the dark palette is applied verbatim.

## Requirements

### Requirement: Two-column grid that collapses < 780px

The system SHALL render a 360px sidebar + fluid main column at viewport widths ≥ 780px, and a single stacked column below 780px.

#### Scenario: Desktop layout exposes both columns

- **GIVEN** viewport width ≥ 780px
- **WHEN** the ledger renders
- **THEN** `grid-template-columns: 360px 1fr` is applied
- **AND** the main column receives the hero cards, chart, breakdown, and detail table

#### Scenario: Mobile layout stacks columns

- **GIVEN** viewport width < 780px
- **WHEN** the ledger renders
- **THEN** `grid-template-columns: 1fr` is applied
- **AND** the inflation grid becomes 3 columns (`.inflation-grid` override)

### Requirement: Dark palette applied verbatim

The system SHALL use the JSX palette as CSS custom properties: `#12171B` page, `#171E24` panel, `#EDEAE3` text, `#D4AF37` gold, `#4FB3A6` teal, `#C9576B` red, `#6B7684` label, `#232B33` border.

#### Scenario: Index card border-left uses the index color

- **GIVEN** an index with `color = "#4FB3A6"`
- **WHEN** the index card renders
- **THEN** `border-left: 3px solid #4FB3A6` is applied
- **AND** the per-index swatch in the breakdown row matches

### Requirement: Horizon input is a number input clamped to 1–60

The system SHALL provide a number input bound to `years` and clamped to `[1, 60]`. Changing `years` triggers `inflation-editor` auto-extend.

#### Scenario: Years = 30 extends inflation to 30 rows

- **GIVEN** inflation currently has 20 rows
- **WHEN** the user changes years from 20 to 30
- **THEN** `inflation.length === 30` after the update
- **AND** the new rows are filled with `avgRateInput` and `real: false` (see `inflation-editor`)

#### Scenario: Years > 60 is clamped

- **GIVEN** years = 60
- **WHEN** the user types `80`
- **THEN** the input rounds to `60` and no error is shown

### Requirement: Add/remove index and add/remove phase per index

The system SHALL support add index, remove index, add phase (per index), remove phase (per index). Removing the last index is disabled; removing the last phase is disabled.

#### Scenario: Remove the last index is disabled

- **GIVEN** exactly one index in the active scenario
- **WHEN** the index card renders
- **THEN** the trash icon is `disabled` (opacity 0.3, `cursor: not-allowed`)

#### Scenario: Remove the last phase is disabled

- **GIVEN** an index with exactly one phase
- **WHEN** the phase row renders
- **THEN** the trash icon is `disabled`

#### Scenario: Adding a phase starts after the last `to`

- **GIVEN** an index with phases `[1, 5]`, `[6, 10]`
- **WHEN** the user clicks "Añadir fase"
- **THEN** the new phase is `[11, years]`

### Requirement: Editable fields per index

The system SHALL allow editing name, initial capital (€), annual rate (%), and each phase's `from` / `to` / `monthly` (€). Editing the name clears any cached `analysis` so the UI does not display a stale source/note.

#### Scenario: Editing name clears cached analysis

- **GIVEN** an index with `name = "Vanguard ..."` and `analysis = { sinceYear: 2013, ... }`
- **WHEN** the user edits `name` to `"Vanguard Global"`
- **THEN** `analysis === null` and `analysisError === null`

#### Scenario: Rate preset chips apply the preset

- **GIVEN** the rate-preset row is rendered with chips "MSCI World 8 · S&P 500 9 · Emergentes 6 · Nasdaq 100 11"
- **WHEN** the user clicks the "S&P 500" chip
- **THEN** `rate === 9`

## Requirements (UI primitives)

### Requirement: Reusable UI primitives mirror JSX class styles

The system SHALL provide `<Field>`, `<PanelTitle>`, `<GhostButton>`, `<IconButton>`, `<Chip>` primitives matching the JSX CSS class behaviors (`ledger-input`, `ghost-btn`, `icon-btn`, `preset-chip`, `name-input`).

#### Scenario: All icon-only buttons have an accessible label

- **GIVEN** any `<IconButton>` renders `<Trash2 />` or `<Plus />`
- **WHEN** the component is in the DOM
- **THEN** `aria-label` is present (required prop, enforced by TypeScript)

#### Scenario: Inputs focus-visible ring uses the gold accent

- **GIVEN** any `ledger-input` is focused via keyboard
- **WHEN** the focus ring renders
- **THEN** the outline is `#C9A227`, 2px

## Edge Cases

- **Long index name:** name input wraps within the available width; no truncation.
- **Negative initial capital:** UI allows it (engine logs and accepts; rare withdrawal-onset scenario).
- **Phase `from > to`:** UI surfaces a red border on the phase row; engine treats as zero-contribution (see `calculation-engine`).
- **Y-axis label width on narrow viewports:** Y-axis gets `width: 44` to avoid collision with tick labels.
- **`index-card` background is `#12171B`** on top of `#171E24` panel — the slight contrast is intentional and matches the JSX.

## Out of Scope

- Drag-to-reorder indices or phases.
- Inline validation tooltips (errors render inline as red border).
- Custom theming (light mode, accent picker).
- Localization of any of the chrome copy (es-ES only in v1).
