# accessibility — Spec

## Purpose

WCAG AA compliance pass for the calculator: color contrast, focus rings, ARIA labels on icon buttons, semantic HTML, and live-region announcements for async status. This spec covers cross-cutting a11y fixes and is verified end-to-end via axe-core and keyboard-only manual testing.

## Requirements

### Requirement: WCAG AA text contrast on dark palette

The system SHALL ensure label and body text colors meet ≥ 4.5:1 contrast against their background. The migration bumps muted labels from `#6B7684` to `#8A959E`.

#### Scenario: Muted label color bump

- **GIVEN** the original JSX palette has `#6B7684` on `#171E24` (~3.2:1)
- **WHEN** the design tokens migrate
- **THEN** the muted label token is `#8A959E` on `#171E24` (≥ 4.5:1)
- **AND** any token still referencing `#6B7684` for body text is replaced with `#8A959E` or brighter

#### Scenario: Gold accent on dark background

- **GIVEN** `#C9A227` is used for focus rings and the eyebrow text on `#12171B` page background
- **WHEN** axe-core runs against the production build
- **THEN** no "color-contrast" violations remain on the gold accents

### Requirement: Icon-only buttons expose an accessible label

The system SHALL enforce `aria-label` (required string prop) on every `<IconButton>` so that destructive actions (Trash2, Plus, Search) have meaningful names.

#### Scenario: TS prop is required

- **GIVEN** a developer writes `<IconButton icon={<Trash2 />}>`
- **WHEN** `tsc --strict` runs
- **THEN** the build fails with "aria-label is required"

#### Scenario: Screen reader reads the label

- **GIVEN** the index card trash button with `aria-label="Eliminar índice"`
- **WHEN** VoiceOver reads the page
- **THEN** it announces "Eliminar índice, botón" rather than just "botón"

### Requirement: Visible focus rings

The system SHALL apply a `:focus-visible` outline (`#C9A227`, 2px, offset 2px) to every interactive element.

#### Scenario: Keyboard tab reveals focus

- **GIVEN** the user tabs into a `.ledger-input`
- **WHEN** the focus indicator appears
- **THEN** the outline is `#C9A227` and ≥ 2px wide with a 2px gap from the input

#### Scenario: Mouse click does not show the focus ring

- **GIVEN** the user clicks the input with a mouse (not a keyboard event)
- **WHEN** `:focus-visible` evaluates
- **THEN** the ring does not appear (only `:focus` is suppressed)

### Requirement: Semantic HTML

The system SHALL use `<main>`, `<aside>`, `<section aria-labelledby>`, `<button>`, and proper heading hierarchy. No `<div onClick>`.

#### Scenario: Page landmarks exist

- **GIVEN** the rendered DOM
- **WHEN** assistive tech queries landmarks
- **THEN** it finds one `<main>`, one `<aside>` (the ledger panel), and `<header>`/`<footer>` regions

#### Scenario: No `<div onClick>` in components

- **GIVEN** the codebase
- **WHEN** a grep for `onClick=` runs against JSX
- **THEN** every `<button>` uses a real `<button>` element with `type="button"`
- **AND** no interactive element relies on `role="button"` to fake it

#### Scenario: Heading levels are sequential

- **GIVEN** the page DOM
- **WHEN** axe-core validates heading order
- **THEN** the document has exactly one `<h1>` ("Calculadora de inversión a largo plazo")
- **AND** `<h2>`/`<h3>` follow in order without skipping levels

### Requirement: Live regions for async status

The system SHALL expose async status (fund lookup, sync, error) through `aria-live` regions.

#### Scenario: Fund lookup error announcement

- **GIVEN** a fund lookup returns `truncated`
- **WHEN** the error renders
- **THEN** an `aria-live="polite"` region carries "La búsqueda necesitó más pasos de los que caben en una respuesta."

#### Scenario: Sync status announced

- **GIVEN** sync transitions to `error`
- **WHEN** the live region updates
- **THEN** the announcement reads "Sincronización fallida. Reintenta."

### Requirement: Keyboard navigation

The system SHALL make every interactive control reachable and operable via Tab + Enter/Space.

#### Scenario: Full keyboard walkthrough

- **GIVEN** the user starts with no input focused
- **WHEN** they Tab through the page
- **THEN** focus order is logical: horizon input → index name → search button → capital/rate → phase from/to/monthly → delete → next index → inflation avg input → grid → export buttons → sync button (if configured)
- **AND** Enter/Space activates the focused button

### Requirement: Motion preferences respected

The system SHALL honor `prefers-reduced-motion`: Recharts animation durations clamp to 0.

#### Scenario: Reduced motion disables chart animation

- **GIVEN** the user has OS-level "reduce motion" enabled
- **WHEN** the chart mounts
- **THEN** Recharts animation duration is set to `0`
- **AND** no transition on currency updates in the hero cards

## Edge Cases

- **High-contrast (forced-colors) mode:** gold borders stay visible; CSS `forced-colors` media query may need overrides in v2.
- **Touch-only devices (no keyboard):** all interactive elements are large enough (≥ 24×24 CSS pixels) per WCAG 2.5.5.
- **Screen reader virtual cursor:** focus rings remain visible.
- **Long names crowding focus rings:** name input stays in tab order even if visually truncated.
- **iOS VoiceOver double-tap confusion on the install prompt:** banner surfaces the action explicitly via `aria-label`.

## Out of Scope

- Localization of ARIA labels (es-ES only in v1).
- Live region translations (es-ES only).
- Full keyboard shortcut map (`?` to show hotkeys) — defer to v2.
- Reflow at 320px width (we're 360px min sidebar; smaller viewports are OUT).
- Speech input controls.
- AAA contrast (the spec targets AA only).
- Screen-reader-optimized table summaries (axe-core-friendly captions are sufficient in v1).
