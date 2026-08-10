# fund-lookup — Spec

## Purpose

Index/fund name autocomplete backed by the Anthropic Claude API (with web search). The browser NEVER calls Anthropic directly; it POSTs `fundName` to `/api/funds/lookup`, which holds `ANTHROPIC_API_KEY` server-side. Successful responses are cached in Dexie for 30 days. The user-facing flow exposes four distinct errors (`truncated`, `no_json`, `bad_json`, `api_error`) plus a `not_configured` state.

## Requirements

### Requirement: Server-side proxy at `/api/funds/lookup`

The system SHALL route all Claude API calls through `src/app/api/funds/lookup/route.ts`. The client SHALL NOT call `api.anthropic.com` directly.

#### Scenario: Server proxy is the only client→Anthropic path

- **GIVEN** a build artifact
- **WHEN** the source is scanned for `api.anthropic.com`
- **THEN** only `route.ts` references it
- **AND** no client bundle includes the Anthropic base URL

#### Scenario: Missing ANTHROPIC_API_KEY returns `not_configured`

- **GIVEN** the env var is unset on the server
- **WHEN** the route is hit
- **THEN** it returns HTTP 503 with `{ ok: false, error: "not_configured" }`
- **AND** the UI disables the "Buscar" button with a tooltip

### Requirement: API key never reaches the client

The system SHALL read `ANTHROPIC_API_KEY` from `process.env` server-side and SHALL NOT embed it in any client-served JavaScript, manifest, or HTML.

#### Scenario: Production bundle has no key

- **GIVEN** a production build with the env var set server-side only
- **WHEN** the JS bundle is scanned for the key string
- **THEN** no occurrence is found (red-green-refactor test against the build output)

### Requirement: Response shape from proxy

The system SHALL return either `{ ok: true, data: { encontrado, nombre_oficial, anio_inicio_datos, rentabilidad_media_anual, fuente, nota } }` or `{ ok: false, error, message }` where `error` is one of the four server-side errors.

#### Scenario: Successful fund found

- **GIVEN** the proxy successfully calls Anthropic
- **WHEN** it returns to the client
- **THEN** `data.encontrado === true` and `data.nombre_oficial` is populated

#### Scenario: Fund not found returns the `nota`

- **GIVEN** `data.encontrado === false`
- **WHEN** the client receives the response
- **THEN** `analysisError` is set to `data.nota` (the user-facing explanation)

### Requirement: Dexie cache with 30-day TTL

The system SHALL persist successful lookups in Dexie's `fundCache` table keyed by the lowercased trimmed `fundName`, with `fetchedAt` and `ttlDays: 30`. A fresh cache hit short-circuits the network call.

#### Scenario: Fresh cache hit returns immediately

- **GIVEN** `fundName = "vanguard global stock"` was looked up 5 days ago
- **WHEN** the user reopens the "Buscar" flow on the same name
- **THEN** the cache returns `data` without hitting the network
- **AND** `fetchedAt` is unchanged

#### Scenario: Stale cache (>30 days) re-fetches

- **GIVEN** a cache entry with `fetchedAt = T0` and `ttlDays: 30`
- **WHEN** the read happens `T0 + 30 days + 1 second` (or later)
- **THEN** the system treats it as stale and issues the network request
- **AND** on success, the entry's `fetchedAt` updates to the new timestamp

### Requirement: Four distinct error surfaces

The system SHALL surface exactly the four documented error types to the user, each with a tailored message.

| Error | Client message (es-ES) |
|---|---|
| `truncated` | "La búsqueda necesitó más pasos de los que caben en una respuesta. Prueba con el nombre exacto del fondo (gestora + índice), suele encontrarlo a la primera." |
| `no_json` | "No se ha podido interpretar la respuesta. Inténtalo de nuevo." |
| `bad_json` | "La respuesta llegó incompleta. Inténtalo de nuevo en unos segundos." |
| `api_error` | "No se pudo contactar con el servicio de análisis. Inténtalo de nuevo." |

#### Scenario: Truncated JSON

- **GIVEN** the response is `data.stop_reason === "max_tokens"` and `extractJsonObject` returns null
- **WHEN** the proxy builds the error
- **THEN** it returns `{ ok: false, error: "truncated" }`

#### Scenario: Network failure

- **GIVEN** Anthropic returns a non-2xx status
- **WHEN** the proxy builds the error
- **THEN** it returns `{ ok: false, error: "api_error" }`

### Requirement: extractJsonObject brace-matching helper

The system SHALL parse the Anthropic response by finding the first `{`, then walking braces depth-first to find the matching `}`. If the document never closes, the response is treated as truncated.

#### Scenario: Nested JSON inside prose

- **GIVEN** text containing `... {"a": {"b": 1}} ...`
- **WHEN** `extractJsonObject` runs
- **THEN** it returns `'{"a": {"b": 1}}'`

#### Scenario: Unterminated JSON

- **GIVEN** text containing `{"a": 1`
- **WHEN** `extractJsonObject` runs
- **THEN** it returns `null`
- **AND** the proxy maps this to `truncated` (with `stop_reason === "max_tokens"` check) or `no_json`

### Requirement: Client debounce and button gating

The system SHALL debounce the "Buscar" button client-side (≥ 1s between clicks) and disable it when the input is empty, when a request is in flight, and when `ANTHROPIC_API_KEY` is not configured.

#### Scenario: Rapid double-click is debounced

- **GIVEN** a successful lookup at `T0`
- **WHEN** the user clicks the button again at `T0 + 200ms`
- **THEN** the second click is ignored
- **AND** a hint suggests waiting 1 second

#### Scenario: Empty index name disables the button

- **GIVEN** an empty `name`
- **WHEN** the index card renders
- **THEN** the button has `disabled` attribute and tooltip "Escribe el nombre del fondo"

### Requirement: PWA/runtime cooperation

The service worker SHALL be allowed to network-first the route (5s timeout) so a slow Anthropic call does not freeze the tab. The Dexie cache is the durable cache.

## Edge Cases

- **`fetch` rejected (offline):** proxy returns `api_error`; client surfaces "No se pudo conectar".
- **Concurrent same-name lookups from two panels:** single in-flight promise deduped by `fundName` key.
- **Proxy timeout (≥ 8s server-side):** server returns `api_error`; client-side timeout can be 10s.
- **`fundName` longer than 200 chars:** proxy truncates to 200 chars before sending to Anthropic.
- **`extractJsonObject` finds JSON inside markdown:** strips ```json and ``` fences first.
- **Empty `textBlocks` from Anthropic:** maps to `no_json`.

## Out of Scope

- Per-IP rate limiting (defer to Upstash Ratelimit in v2).
- Edge runtime (nodejs only in v1).
- Haiku model fallback for cost (Sonnet only).
- Multi-step agentic lookups (single-message call).
- Saving fund metadata cross-device (fundCache stays Dexie-only, no Supabase table for it).
