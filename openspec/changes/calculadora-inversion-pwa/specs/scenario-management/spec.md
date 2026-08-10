# scenario-management — Spec

## Purpose

Multi-scenario CRUD: users can create, list, rename, duplicate, delete, and set-active on any number of persisted scenarios. Each scenario is a self-contained calculadora (years, indices, phases, inflation). One scenario is "active" at any time; the active scenario is what the ledger UI displays.

## Requirements

### Requirement: CRUD on the scenario collection

The system SHALL support `create`, `list`, `rename`, `duplicate`, `delete`, and `setActive` against the persisted scenario collection.

#### Scenario: Create seeds the default scenario

- **GIVEN** an empty store
- **WHEN** the user opens the app for the first time
- **THEN** a scenario with the default seed (2 indices, 20y, 2.8% avg inflation) is created and marked active
- **AND** the new scenario has `schemaVersion: 1`

#### Scenario: List returns all persisted scenarios

- **GIVEN** three persisted scenarios
- **WHEN** the store is listed
- **THEN** the result includes all three, ordered most-recently-updated first

#### Scenario: Rename updates only `updatedAt`

- **GIVEN** a scenario with `createdAt = T0`
- **WHEN** the user renames it
- **THEN** `createdAt` remains `T0`
- **AND** `updatedAt` advances to the new server/client timestamp

#### Scenario: Duplicate creates an independent copy

- **GIVEN** a scenario `S1`
- **WHEN** the user duplicates it
- **THEN** a new scenario `S2` exists with a fresh `id`, identical `indices`/`phases`/`inflation`, and `createdAt === updatedAt`
- **AND** editing `S2` does not modify `S1`

#### Scenario: Delete the non-active scenario is silent

- **GIVEN** a non-active scenario
- **WHEN** the user clicks delete
- **THEN** the scenario is removed from Dexie immediately
- **AND** no confirmation prompt is required

#### Scenario: Delete the active scenario requires confirmation

- **GIVEN** the active scenario
- **WHEN** the user clicks delete
- **THEN** a confirmation dialog appears ("¿Eliminar el escenario activo?")
- **AND** only confirming removes it from Dexie

### Requirement: At most one active scenario

The system SHALL enforce a single active scenario at any time across all loaded state.

#### Scenario: Setting a scenario active deactivates the previous one

- **GIVEN** scenarios `A` (active) and `B` (not active)
- **WHEN** the user sets `B` active
- **THEN** `B.active === true` and `A.active === false`
- **AND** the ledger UI re-renders against `B`

#### Scenario: After deleting the active scenario, another becomes active

- **GIVEN** scenarios `A` (active) and `B` (not active)
- **WHEN** the user deletes `A` and confirms
- **THEN** `B` is automatically promoted to active
- **AND** if no scenario remains, the engine runs against an empty input (see `calculation-engine`)

### Requirement: Persistence on every mutation

The system SHALL persist each mutation to Dexie synchronously before the store method returns.

#### Scenario: Mutation survives a reload

- **GIVEN** a scenario with 3 phases in memory
- **WHEN** the user adds a 4th phase and refreshes the browser
- **THEN** the rehydrated scenario has 4 phases

### Requirement: Active scenario drives the ledger UI

The system SHALL display the active scenario in the ledger UI; switching active scenario re-renders all panels and the engine output.

#### Scenario: Switching active scenario updates every panel

- **GIVEN** two scenarios with different years and indices
- **WHEN** the user switches the active scenario
- **THEN** the horizon input, indices list, inflation grid, hero cards, chart, and detail table all reflect the new scenario

## Edge Cases

- **Dexie unavailable (e.g., private browsing):** mutations live in-memory only; a banner warns "Cambios no persistidos".
- **Concurrent rename from two tabs:** last-writer-wins at reload; the sync layer (see `cloud-sync`) resolves across devices.
- **Scenario with zero indices:** allowed; UI shows an empty-state and "Añadir índice" prompt.
- **`schemaVersion` mismatch on read:** the store skips the record and surfaces a migration notice; v1 has no migrations so this is a no-op path.
- **Long scenario names (≥ 80 chars):** truncated with ellipsis in the sidebar; full name shown in the rename input.

## Out of Scope

- Sharing scenarios via URL or deep link (v2).
- Scenario folders / tags / search.
- Import from CSV (CSV export/import of scenarios lives in `export`).
- Per-field undo/redo.
- Multi-user real-time collaboration.
