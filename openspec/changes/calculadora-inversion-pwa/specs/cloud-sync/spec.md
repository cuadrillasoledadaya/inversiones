# cloud-sync — Spec

## Purpose

Optional cloud sync of scenarios to a Supabase project, gated entirely by env vars. When `NEXT_PUBLIC_SUPABASE_URL` or `NEXT_PUBLIC_SUPABASE_ANON_KEY` are missing, the sync feature is hidden (not disabled-with-error) and the app behaves as Dexie-only. Scenarios are pushed/pulled manually in v1; conflict resolution is LWW using the server's `now()` timestamp.

## Requirements

### Requirement: Sync is no-op when env vars are missing

The system SHALL detect missing Supabase env vars at boot and hide the sync UI entirely.

#### Scenario: Boot without env vars

- **GIVEN** neither `NEXT_PUBLIC_SUPABASE_URL` nor `NEXT_PUBLIC_SUPABASE_ANON_KEY` is set
- **WHEN** the app boots
- **THEN** no "Sincronizar" or "Pull" button is rendered in the sidebar
- **AND** `syncStore.isConfigured === false`
- **AND** Dexie continues to work as the only persistence

#### Scenario: Boot with env vars set

- **GIVEN** both env vars are set
- **WHEN** the app boots
- **THEN** the sync UI surfaces the sync button + status indicator
- **AND** Supabase client is lazily created on first sync

### Requirement: Manual push/pull, no auto-sync

The system SHALL provide two user actions: "Subir escenarios a la nube" (push dirty) and "Traer escenarios de la nube" (pull + merge). Auto-sync is out of scope for v1.

#### Scenario: Push uploads dirty scenarios

- **GIVEN** a scenario with `syncStatus === 'dirty'`
- **WHEN** the user clicks "Subir"
- **THEN** the scenario row is upserted into Supabase with `user_id = settings.userId`
- **AND** the scenario's `syncStatus` becomes `synced` on success

#### Scenario: Pull merges remote scenarios

- **GIVEN** the user clicks "Traer de la nube"
- **WHEN** the call returns rows for `user_id`
- **THEN** for each remote scenario not present locally, it is inserted
- **AND** for each scenario present in both, the LWW rule applies (see next requirement)

### Requirement: Last-write-wins on `updatedAt`

The system SHALL resolve conflicts by comparing the server's `updated_at` (trusted via DB trigger) against the local `updatedAt`. The later timestamp wins; the loser receives a toast notification.

#### Scenario: Local is newer

- **GIVEN** local `updatedAt = T1`, server `updated_at = T0`, `T1 > T0`
- **WHEN** the merge runs
- **THEN** the local scenario's data is pushed back to Supabase
- **AND** a toast appears "Versión local restaurada en <scenario name>"

#### Scenario: Server is newer

- **GIVEN** local `updatedAt = T0`, server `updated_at = T1`, `T1 > T0`
- **WHEN** the merge runs
- **THEN** the server row overwrites local Dexie
- **AND** a toast appears "Cambios locales sobrescritos por la versión de la nube en <scenario name>"

### Requirement: Server-trusted `updated_at`

The system SHALL rely on a Supabase DB trigger (`set_updated_at = now()` on update) so the timestamp is set server-side, NEVER client-side.

#### Scenario: Push inserts with server `now()`

- **GIVEN** the client posts a scenario body
- **WHEN** the row is inserted
- **THEN** the DB trigger populates `created_at` and `updated_at` via `now()`
- **AND** the row's `updated_at` is read back via `.select().single()` and stored locally

#### Scenario: Push update uses server `now()`

- **GIVEN** the client posts an update to an existing row
- **WHEN** the row is updated
- **THEN** the DB trigger bumps `updated_at`
- **AND** the client cannot override the timestamp

### Requirement: Anonymous identity

The system SHALL identify the local user by a UUID stored in `settings.userId`. No email or password is collected in v1; cross-device sync is achieved by copy-paste of the UUID (documented in a help tooltip).

#### Scenario: Anonymous user persists across reloads

- **GIVEN** `settings.userId === U` after first boot
- **WHEN** the user reloads
- **THEN** `U` is reused (no rotation)

#### Scenario: User pastes a different UUID

- **GIVEN** the user opens the "Cambiar usuario" panel and pastes a UUID
- **WHEN** they confirm
- **THEN** `settings.userId` is updated
- **AND** the next pull merges against the new user's data

### Requirement: Sync status UI

The system SHALL surface one of four statuses at all times: `idle`, `syncing`, `success`, `error`. The sync UI shows the current status with a colored indicator.

| Status | Indicator (color) |
|---|---|
| `idle` | neutral (`#6B7684`) |
| `syncing` | gold (`#C9A227`) |
| `success` | teal (`#4FB3A6`) |
| `error` | red (`#C9576B`) |

#### Scenario: Status transitions

- **GIVEN** status `idle`
- **WHEN** a sync starts
- **THEN** status → `syncing`
- **AND** on success → `success` (auto-reverts to `idle` after 3s)
- **AND** on error → `error` (sticky until user retries)

### Requirement: Sync announcements via live region

The system SHALL expose sync status updates via `aria-live="polite"` for screen reader users.

#### Scenario: Error announced

- **GIVEN** status becomes `error`
- **WHEN** the live region is read
- **THEN** the message is "Sincronización fallida. Reintenta."

## Edge Cases

- **Network offline during push:** status → `error`; scenario stays `dirty`.
- **Two devices push same scenario:** server-side `updated_at` trigger ensures the second writer's timestamp is later and wins on the third device's pull.
- **Supabase returns 401 (invalid anon key):** status → `error`, message "Clave Supabase inválida".
- **Supabase returns 5xx:** status → `error`, message "No se pudo contactar con la nube", auto-retry is OFF (manual).
- **Schema changes mid-flight:** the client uses `schemaVersion` to detect migrations; mismatched versions are stored locally without pushing.
- **RLS policy drift:** v1 runs with RLS disabled and `user_id` as the auth; v2 will enable RLS.

## Out of Scope

- Supabase Auth (email magic link, OAuth) — defer to v2.
- Auto-sync on mutation (manual button only in v1).
- Per-field diff or vector-clock conflict resolution — whole-scenario replace only.
- Real-time subscriptions (`supabase.channel(...)`) — defer to v2.
- Cross-device notification when sync updates — defer to v2.
- Push notifications on schema migrations.
