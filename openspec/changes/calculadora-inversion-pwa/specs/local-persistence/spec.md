# local-persistence — Spec

## Purpose

Local-first persistence layer using Dexie 4 (IndexedDB). All scenarios, fund-lookup cache, and app metadata live in the browser first; cloud sync (see `cloud-sync`) is a later overlay. Zustand stores serialize their persisted fields to Dexie on every change, debounced 250ms, and rehydrate on app boot.

## Requirements

### Requirement: Dexie schema

The system SHALL open a Dexie 4 database with three tables: `scenarios`, `fundCache`, `settings`. Primary keys and indices are exactly as declared below.

#### Scenario: Schema opens at version 1

- **GIVEN** a fresh browser
- **WHEN** the app boots
- **THEN** Dexie opens `inversiones@1` with:
  ```
  scenarios: '&id, name, updatedAt, active'
  fundCache: '&key, fetchedAt'
  settings: '&key'
  ```

#### Scenario: Stored scenario shape matches `PersistedIndex`

- **GIVEN** a scenario written via the store
- **WHEN** the record is read back from Dexie
- **THEN** every `Index` has `analyzing === false`, `analysis === null`, `analysisError === null` (transient fields are excluded — see `scenario-data-model`)

### Requirement: Zustand hydration on boot

The system SHALL hydrate each persisted Zustand store from Dexie on app load, before the first render of the calculator island.

#### Scenario: First boot with prior data restores immediately

- **GIVEN** a scenario with 30 phases persisted last session
- **WHEN** the user reopens the app
- **THEN** the ledger renders with 30 phases
- **AND** no flash of empty state is visible (skeleton < 200ms is acceptable)

#### Scenario: First boot with no prior data seeds the default

- **GIVEN** an empty IndexedDB
- **WHEN** the app boots
- **THEN** the default seed scenario (2 indices, 20y, 2.8% avg inflation) is written and marked active

### Requirement: Debounced serialization on change

The system SHALL subscribe to each persisted Zustand store and serialize to Dexie 250ms after the last mutation.

#### Scenario: Rapid changes coalesce into one write

- **GIVEN** a user typing in the years input
- **WHEN** five `onChange` events fire within 250ms
- **THEN** exactly one Dexie write occurs (debounced)

#### Scenario: Final state always persists

- **GIVEN** the user makes the last edit and walks away
- **WHEN** ≥ 250ms have elapsed since the last mutation
- **THEN** the latest state is written to Dexie

### Requirement: Transient UI state excluded

The system SHALL NOT serialize transient UI state (sidebar open/closed, scroll position, modal open, hover, focused element, the `analyzing` flag, the current `analysis`, `analysisError`).

#### Scenario: Scenario row restores without transient fields

- **GIVEN** an `Index` with `analyzing: true` in memory
- **WHEN** persisted and rehydrated
- **THEN** the restored `Index` has `analyzing: false`

### Requirement: Fund cache read/write API

The system SHALL expose `getFundCache(key)` and `putFundCache(entry)` against the `fundCache` table. Cache freshness is computed as `Date.now() − new Date(fetchedAt).getTime() < ttlDays × 86_400_000`.

#### Scenario: Fresh hit returns payload

- **GIVEN** `fetchedAt` is 5 days old, `ttlDays: 30`
- **WHEN** `getFundCache(key)` is called
- **THEN** the entry's `payload` is returned

#### Scenario: Stale hit returns null

- **GIVEN** `fetchedAt` is 31 days old
- **WHEN** `getFundCache(key)` is called
- **THEN** it returns `null` (cache miss)

### Requirement: Settings table for app metadata

The system SHALL persist non-scenario metadata under the `settings` table with string keys.

| Key | Value type | Purpose |
|---|---|---|
| `userId` | `string` (UUID) | Anonymous sync user id |
| `installPromptDismissedAt` | `string` (ISO) | PWA install dismissal timestamp |
| `lastSyncAt` | `string \| null` | Last successful cloud sync |

#### Scenario: UserId is created on first boot

- **GIVEN** the settings table is empty
- **WHEN** the app boots
- **THEN** a `userId` (nanoid UUID) is generated and stored
- **AND** it is reused across sessions on the same device

## Edge Cases

- **Private browsing mode (IndexedDB blocked):** Dexie throws on open; the app falls back to in-memory only with a yellow banner "Cambios no persistidos".
- **Quota exceeded on write:** the store catches the error, retries once after 1s, and surfaces a toast "Sin espacio local — exporta el escenario".
- **Stale `settings` row deleted by user:** the next boot restores the default, generating a fresh `userId`.
- **Multi-tab same database:** Dexie handles cross-tab locking automatically; no manual coordination required.
- **Date math in non-UTC locales:** all time comparisons use UTC ISO strings; no local-tz math.

## Out of Scope

- Cloud sync orchestration (see `cloud-sync`).
- Schema migrations beyond v1 (no migration code yet; `schemaVersion` is recorded but not used in v1).
- Conflict resolution (Dexie is single-device, single-source; conflict resolution lives in `cloud-sync`).
- Backup/export to a local file (covered by `export`).
- Encryption-at-rest (defer to v2 once auth lands).
