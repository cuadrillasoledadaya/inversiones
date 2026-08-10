# scenario-data-model — Spec

## Purpose

Canonical TypeScript type definitions for every domain entity the calculator deals with: scenarios, indices, phases, inflation rows, fund-lookup cache entries, and sync metadata. All other capabilities (engine, stores, UI, persistence) import from this single module — there is no second source of truth for the data shape. Includes branded ID types so a `ScenarioId` can never be passed where a `PhaseId` is expected.

## Requirements

### Requirement: Branded ID types

The system SHALL define `ScenarioId`, `IndexId`, `PhaseId`, and `UserId` as nominal/branded types so the compiler distinguishes them.

#### Scenario: ID types are not interchangeable

- **GIVEN** a function accepting `PhaseId`
- **WHEN** a caller passes a `ScenarioId`
- **THEN** `tsc --strict` rejects the call with a type error

### Requirement: Scenario shape

The system SHALL define `Scenario` as `{ id, schemaVersion, name, years, indices, inflation, createdAt, updatedAt }`.

#### Scenario: Required vs optional fields are explicit

- **GIVEN** a `Scenario` literal
- **WHEN** the literal omits any of `id`, `schemaVersion`, `years`, `indices`, `inflation`, `createdAt`, `updatedAt`
- **THEN** `tsc --strict` rejects the literal

#### Scenario: Timestamps are ISO-8601 strings

- **GIVEN** a `Scenario`
- **WHEN** code reads `createdAt` or `updatedAt`
- **THEN** the value is a string matching `/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:?\d{2})$/`
- **AND** runtime parsing is the consumer's responsibility (engine never re-parses them)

### Requirement: PersistedIndex excludes transient lookup state

The system SHALL expose `PersistedIndex = Omit<LiveIndex, 'analyzing' | 'analysis' | 'analysisError'>` and use it for everything that crosses the Dexie or Supabase boundary.

#### Scenario: Transient fields are not serialized

- **GIVEN** a fully populated `LiveIndex` (with `analyzing`, `analysis`, `analysisError`)
- **WHEN** it is persisted to Dexie or Supabase
- **THEN** the stored record matches `PersistedIndex` only
- **AND** restoring a persisted record restores `analyzing === false`, `analysis === null`, `analysisError === null`

### Requirement: InflationRow carries the `real` flag

The system SHALL define `InflationRow = { year: number, rate: number, real: boolean }` where `real === true` marks user-edited (real-world) values vs. auto-filled estimates.

#### Scenario: `real` flag round-trips through export/import

- **GIVEN** a scenario where year 3 was manually edited
- **WHEN** exported to JSON and re-imported
- **THEN** `inflation[2].real === true` and `inflation[2].rate === <the manual value>`

### Requirement: Fund cache and sync metadata shapes

The system SHALL define `FundCacheEntry = { key: string, fundName: string, fetchedAt: string, ttlDays: number, payload: FundLookupResponse }` and `SyncMeta = { userId: UserId, lastSyncAt: string | null, schemaVersion: number }`.

#### Scenario: FundCacheEntry has a 30-day TTL by default

- **GIVEN** any newly written `FundCacheEntry`
- **WHEN** read back within 30 days of `fetchedAt`
- **THEN** the entry is treated as fresh by `local-persistence`
- **AND** after 30 days, `fund-lookup` treats it as stale and re-fetches

### Requirement: Currency is single-valued (EUR)

The system SHALL NOT ship a `Currency` enum or `currency: string` field in v1; all amounts are EUR with locale `es-ES`.

#### Scenario: Multi-currency code is rejected

- **GIVEN** a feature request to support USD
- **WHEN** the change is reviewed against this spec
- **THEN** the reviewer can point to this spec as the basis for deferring to v2

## Edge Cases

- **`schemaVersion` migration:** when `schemaVersion` on disk differs from current, migration is the consumer's job; this spec only defines the field.
- **`phase.from > phase.to`:** engine rejects (see `calculation-engine`); the type system permits it because validation lives in the engine.
- **`UserId` carries no PII:** it is a UUID generated client-side; no email or name is stored.
- **`FundLookupResponse` defines the wire shape returned by the Anthropic proxy** (`encontrado`, `nombre_oficial`, `anio_inicio_datos`, `rentabilidad_media_anual`, `fuente`, `nota`); the client type system does not allow extension without updating this spec.

## Out of Scope

- Per-field diff / vector-clock entries, transaction logs.
- Server-side queryable fields (the Supabase payload is opaque `jsonb`).
- Multi-currency or tokenized amounts.
- Localization of currency display (only es-ES formatting in v1).
- A versioning loader/migrator — this spec only defines the types.
