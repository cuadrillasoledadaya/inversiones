# export — Spec

## Purpose

Two file-based backup/transfer formats for a scenario: CSV (year-by-year detail table) and JSON (full scenario with analysis metadata). Both export and JSON-import live in this spec. Filenames follow a stable slug + ISO date pattern. Round-trip JSON import restores the scenario identically within display-rounding tolerance.

## Requirements

### Requirement: CSV export of the active scenario

The system SHALL export the active scenario's year-by-year table as a CSV with a metadata header followed by the rows.

#### Scenario: Header rows + data rows

- **GIVEN** an active scenario
- **WHEN** the user clicks "Exportar CSV"
- **THEN** the downloaded file starts with:
  ```
  # Calculadora de inversión — Escenario: <name>
  # Exportado: <YYYY-MM-DD HH:MM>
  # Horizonte: <years> años · Índices: <count>
  ```
  followed by columns `Year,Aportado,Nominal,Real,GananciaReal` and one row per year.

#### Scenario: Numeric columns are EUR-formatted with comma decimals (es-ES)

- **GIVEN** `yearly[0].nominal = 12345.67`
- **WHEN** the CSV row is written
- **THEN** the Nominal cell value is `12.346 €` (rounded to whole euros)
- **AND** the decimal separator is `,` per es-ES

### Requirement: JSON export covers the full scenario

The system SHALL export the full scenario object — including `schemaVersion`, `name`, `years`, `indices` (with phases), `inflation`, `createdAt`, `updatedAt`, and a serialized snapshot of engine output (`yearly`, `totals`, `perIndexFinal`).

#### Scenario: JSON shape

- **GIVEN** the active scenario
- **WHEN** the user clicks "Exportar JSON"
- **THEN** the file content matches:
  ```json
  {
    "schemaVersion": 1,
    "scenario": { "id": "...", "name": "...", "years": 20, "indices": [...], "inflation": [...], "createdAt": "...", "updatedAt": "..." },
    "analysis": { "yearly": [...], "totals": {...}, "perIndexFinal": [...] },
    "exportedAt": "2026-08-10T..."
  }
  ```

### Requirement: Filename pattern

The system SHALL name exports as `<scenario-slug>-<YYYYMMDD>.<ext>`.

#### Scenario: Slug sanitization

- **GIVEN** a scenario named `"Plan Retiro 2026/27 — versión final"`
- **WHEN** the export is triggered
- **THEN** the filename is `plan-retiro-2026-27-version-final-20260810.json`
- **AND** any character outside `[a-z0-9-]` is replaced with `-`, runs of `-` are collapsed, leading/trailing `-` are trimmed

### Requirement: JSON import round-trip

The system SHALL accept an exported JSON file, validate `schemaVersion`, and replace or add the scenario in Dexie.

#### Scenario: Schema match restores the scenario

- **GIVEN** a JSON file with `schemaVersion: 1`
- **WHEN** the user picks the file and confirms
- **THEN** the scenario is added to Dexie (or replaces an existing scenario with the same `id`)
- **AND** the engine output matches the embedded `analysis` snapshot within ±1 EUR per row (display-rounding tolerance)

#### Scenario: Schema mismatch surfaces an error

- **GIVEN** a JSON file with `schemaVersion: 2`
- **WHEN** the user picks the file
- **THEN** the import is rejected with the message "Formato incompatible (schemaVersion 2). Actualiza la app."
- **AND** nothing is written

#### Scenario: Unknown scenario id inserts as new

- **GIVEN** an imported scenario with `id = X` not yet present in Dexie
- **WHEN** the import completes
- **THEN** a new scenario is added
- **AND** it is NOT marked active unless the imported scenario was active

### Requirement: Backup-first workflow

The system SHALL display export/import buttons in the sidebar bottom under a "Copia de seguridad" section, visible even when sync is unconfigured (so non-Supabase users have a backup path).

#### Scenario: Buttons render in the sidebar

- **GIVEN** the sidebar renders
- **WHEN** the bottom section mounts
- **THEN** it shows "Exportar CSV", "Exportar JSON", "Importar JSON" buttons with tooltips

## Edge Cases

- **Browser blocks download:** the system surfaces "El navegador bloqueó la descarga. Permítela y vuelve a intentarlo."
- **CSV truncated mid-row:** the writer catches the stream error, rolls back the file, and surfaces a toast.
- **JSON file > 5MB:** the reader streams; UI shows "Leyendo archivo…".
- **Filename collision on subsequent exports:** each export uses its own timestamp; no overwrite.
- **Importing while a different scenario is active:** active scenario does NOT change unless the import covers it (or unless the user requests it explicitly).
- **CSV opened in Excel:** column separator must work with es-ES locale (semicolon `;` would break; we use comma and rely on Excel auto-detect or RFC 4180 quoted strings).

## Out of Scope

- Excel XLSX export (CSV only in v1).
- Importing from CSV (only export).
- PDF export.
- Sharing via URL (defer to v2).
- Selective export (only one index, only years 5–10) — full scenario only in v1.
- Compression (gzip) of JSON exports.
