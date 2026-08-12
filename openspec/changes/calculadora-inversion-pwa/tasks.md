# Tasks: Calculadora de Inversión PWA

> Source of truth: `calculadora-inversion.jsx` (791 lines)
> Specs: `./specs/<capability>/spec.md` (12 files)
> Design: `./design.md` (643 lines, especially §11)
> Locked goldens: `nominal=234206.60`, `real=134814.57`, `contributed=103000.00`, `gainReal=75525.46`

Strict TDD is **enabled**. Every task that ships production code opens with a failing test. `sdd-apply` will refuse to merge a PR whose test file is empty or contains only `it.todo`.

---

## Phase 0 — Scaffold Prerequisite (BLOCKS every PR)

Phase 0 is a separate work unit on the base branch — NOT a PR-able work unit. Its purpose is to prove the toolchain works before any capability work starts.

### Task 0.1: Initialize Next.js 15 + TypeScript strict + Vitest
- `pnpm create next-app@latest .` (App Router, TS, no eslint preinstalled — we'll add our own), then strip demo content
- Add `vitest@3`, `@vitest/coverage-v8`, `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`, `jsdom`, `msw`
- Add `decimal.js@10`, `dexie@4`, `zustand@5`, `recharts@2`, `lucide-react`
- Configure `tsconfig.json` strict + `webworker` lib, `vitest.config.ts` (jsdom env, alias `@/*` → `src/*`), `vitest.setup.ts`, `prettier.config.mjs`, `eslint.config.js` (flat config)
- **Files**: `package.json`, `tsconfig.json`, `vitest.config.ts`, `vitest.setup.ts`, `prettier.config.mjs`, `eslint.config.js`, `.gitignore`, `.editorconfig`, `.env.example`
- **Verify**: `pnpm install` succeeds; `pnpm vitest run` exits 0 with one trivial test; `pnpm typecheck` clean; `pnpm lint` clean; `pnpm build` succeeds

### Task 0.2: Add Serwist PWA + manifest + offline fallback
- `pnpm add @serwist/next serwist`
- Create `src/app/sw.ts` with `serwist` exports (`default`, `serwist = { ... }`)
- Configure `next.config.ts` with `withSerwistInit(...)` wrapper and `swSrc: 'src/app/sw.ts'`, `swDest: 'public/sw.js'`, `reloadOnOnline: true`
- Create `src/app/manifest.ts` returning a `MetadataRoute.Manifest` with name, short_name, start_url `/es`, scope `/es`, display `standalone`, theme_color `#D4AF37`, background_color `#12171B`, icons 192/512/512-maskable
- Create `public/offline.html` (basic dark page with "Estás sin conexión" + link to `/es`)
- **Files**: `src/app/sw.ts`, `src/app/manifest.ts`, `next.config.ts`, `public/offline.html`
- **Verify**: `pnpm build` emits `public/sw.js` AND `public/manifest.webmanifest`; both files are reachable from the dev server; Lighthouse PWA "installable" check passes locally

### Task 0.3: Add Supabase client (env-gated) + Dexie 4
- `pnpm add @supabase/supabase-js`
- Create `src/lib/supabase/client.ts` that returns `null` if `NEXT_PUBLIC_SUPABASE_URL` or `NEXT_PUBLIC_SUPABASE_ANON_KEY` is missing (NOT a hard error)
- Add `.env.example` with `NEXT_PUBLIC_SUPABASE_URL=` and `NEXT_PUBLIC_SUPABASE_ANON_KEY=` placeholders + `ANTHROPIC_API_KEY=`
- Create `src/lib/db/dexie.ts` with empty schema (tables filled in PR 2)
- **Files**: `src/lib/supabase/client.ts`, `src/lib/db/dexie.ts`, `.env.example`
- **Verify**: `pnpm build` succeeds; in browser console with no env vars, `getSupabaseClient()` returns `null` and the UI does not render any sync controls; Dexie `db.open()` resolves

### Task 0.4: Tailwind 4 + tokens.css + UI primitives
- `pnpm add tailwindcss@4 @tailwindcss/postcss postcss`
- Configure Tailwind 4 via PostCSS (`postcss.config.mjs`)
- Create `src/styles/tokens.css` with CSS custom properties for the JSX palette: `--bg-page: #12171B`, `--bg-panel: #171E24`, `--fg: #EDEAE3`, `--gold: #D4AF37`, `--teal: #4FB3A6`, `--red: #C9576B`, `--muted: #8A959E` (post-WCAG bump), `--gold-focus: #C9A227`
- Add fonts via `next/font/google`: Fraunces (headings), IBM Plex Mono (numbers), Inter (body)
- Create `src/components/ui/IconButton.tsx` — TS-enforced `aria-label` prop (use a wrapper around `lucide-react` icons that requires `aria-label: string` or errors at compile)
- Create `src/components/ui/{Button,Field,Panel,PresetChip}.tsx`
- Create `src/styles/globals.css` importing tokens.css + Tailwind base
- **Files**: `postcss.config.mjs`, `src/styles/{tokens,globals}.css`, `src/app/layout.tsx`, `src/app/[locale]/layout.tsx`, `src/components/ui/*.tsx`
- **Verify**: dark palette renders; manual contrast check on `#8A959E` against `#171E24` ≥ 4.5:1; IconButton refuses to compile without `aria-label`

### Phase 0 Gate

ALL four tasks must pass before PR 1 starts. If `pnpm build` does NOT emit `public/sw.js`, STOP and surface. Do NOT proceed to PR 1 with a broken Serwist.

---

## PR 1 — Types + Engine + Golden Values

- **Scope**: pure engine + canonical types + locked golden test
- **Files**: `src/lib/simulation/{types.ts,engine.ts,validate.ts,format.ts,errors.ts}`, `src/lib/simulation/__tests__/{engine,validate,format}.spec.ts`, `tests/golden/{seed,60y}.spec.ts`
- **Dependencies**: Phase 0
- **Line estimate**: ~280
- **Test plan**: 100% engine coverage, golden seed test locks 234206.60/134814.57/103000.00, 60y regression (non-NaN, monotonicity only — no goldens)

### [x] Task 1.1: EngineInput / EngineOutcome / EngineInputError types (RED then GREEN)
- Write `types.spec.ts` failing for missing types
- Create `types.ts` with branded IDs (`ScenarioId`, `IndexId`, `PhaseId`) and `EngineInput` / `EngineOutcome` / `YearlyRow` / `PerIndexFinal` interfaces
- Create `errors.ts` with `EngineInputError extends Error` and `EngineErrorReason = 'INVALID_YEARS' | 'INVALID_INFLATION_LENGTH' | 'NAN_VALUE' | 'PHASE_OUT_OF_RANGE' | 'OVERLAPPING_PHASES'`
- **Verify**: types compile; `pnpm vitest run src/lib/simulation/types.spec.ts` passes
- Done: branded helpers (`createIndexId`, `createPhaseId`, `createScenarioId`) used across all spec files; `createScenarioId` has a dedicated test.

### [x] Task 1.2: Monthly compounding core (RED then GREEN)
- RED: 1 index, 1 phase from=1 to=1, initial=0, rate=8, monthly=200 → year 1 balance ≈ `200 * ((1 + (1.08)^(1/12) - 1)^12 - 1) / ((1.08)^(1/12) - 1)` ≈ 2407.34
- GREEN: implement `monthlyReturn = (1 + rate/100)^(1/12) - 1`, per-month loop `balance *= (1+mr); balance += monthly; contributed += monthly`
- **Verify**: `engine.spec.ts` test passes

### [x] Task 1.3: Phase resolution by year (RED then GREEN)
- RED: index with two phases (1→3 monthly=100, 5→10 monthly=300), years=10; assert year 4 contributed = 100*12 only (phase 1 covered years 1-3, gap year 4 has 0, phase 2 covers 5-10 with 300 monthly)
- GREEN: implement `monthlyForYear(phases, y)` returning the matching phase's monthly
- **Verify**: test passes

### [x] Task 1.4: Inflation cumInflation + real value (RED then GREEN)
- RED: 1 index, 1 phase, 20 years, 2.8% inflation each year → real/nominal ratio at year 20 ≈ `1 / 1.028^20` ≈ 0.5753
- GREEN: implement annual `cumInflation *= (1 + rate/100)`, `real = nominal / cumInflation`
- **Verify**: test passes

### [x] Task 1.5: Multiple indices aggregation (RED then GREEN)
- RED: 2 indices, sum of perIndexFinal.balance === totals.nominal
- GREEN: implement aggregation
- **Verify**: test passes

### [x] Task 1.6: EngineInputError typed rejections (RED then GREEN)
- RED tests: NaN initial → `NAN_VALUE`; years=0 → `INVALID_YEARS`; inflation.length=10 but years=20 → `INVALID_INFLATION_LENGTH`; phase from=10 to=5 → `PHASE_OUT_OF_RANGE`; overlapping phases → `OVERLAPPING_PHASES`
- GREEN: engine returns `EngineInputError` (NEVER throws unhandled)
- **Verify**: tests pass; engine NEVER throws — always returns `{ ok: false, error }` or `{ ok: true, result }`

### [x] Task 1.7: Golden seed test (RED then GREEN)
- Lock canonical values from design §9: `nominal=234206.60`, `real=134814.57`, `contributed=103000.00`, `gainReal=75525.46`
- 60y test: non-NaN + monotonicity (no goldens)
- **Verify**: `tests/golden/seed.spec.ts` passes with `toBeCloseTo(value, 2)`

### [x] Task 1.8: REFACTOR pass
- Extract `monthlyReturn(rate)`, `phaseForYear(phases, year)`, `cumInflationForYear(inflation)` as pure helpers
- Remove duplication
- **Verify**: 100% coverage maintained; tests still green
- Done: all 36 `no-explicit-any` lint errors + unused-var warnings cleared via branded helpers; `pnpm typecheck` 0 errors, `pnpm lint` 0 errors, coverage 100% on `src/lib/simulation/` (per `vitest.config.ts` perFile thresholds).

### PR 1 Gate

`pnpm vitest run` green; `pnpm typecheck` clean; `pnpm lint` 0 errors; coverage report shows 100% line + branch on `src/lib/simulation/`.

---

## PR 2 — Dexie + Zustand + Inflation Store Fix

- **Scope**: Dexie schema, three Zustand stores, inflation invariant enforcement (the JSX bug fix)
- **Files**: `src/lib/db/{dexie,scenarios,fund-cache}.ts`, `src/stores/{scenario,ui,sync}-store.ts`, `src/lib/inflation/{store,normalize}.ts`, `src/lib/persistence/{serializer,hydrate}.ts`
- **Dependencies**: PR 1
- **Line estimate**: ~340
- **Test plan**: store actions tested with Zustand vanilla; inflation fix has dedicated regression test; Dexie mocked with `vi.mock`

### [x] Task 2.1: Dexie schema + open (RED then GREEN)
- RED: open Dexie DB named `calculadora-inversiones`; verify tables exist (empty)
- GREEN: `Dexie` class with `scenarios`, `fundCache`, `settings` tables + indexes (`scenarios.updatedAt`, `fundCache.cachedAt`)
- **Verify**: test passes
- Done: `src/lib/db/dexie.ts` (3 tables, &id/&key primary keys, indexes on name/updatedAt/isActive/fetchedAt); 7 cases in `dexie.spec.ts`.

### [x] Task 2.2: Zustand scenario store with partialize (RED then GREEN)
- RED: `useScenarioStore` with create/duplicate/rename/delete/setActive actions + persistence via Dexie (debounced 400ms)
- GREEN: implement; partialize excludes transient state (`ui.openAccordion`, `scroll.y`, etc.)
- **Verify**: tests pass for every action
- Done: `src/stores/scenario-store.ts` with createDefaultScenario seed (20y, Vanguard Global + EM, 2.8% avgRateInput), all CRUD actions, and the DB CRUD helpers in `src/lib/db/{scenarios,fund-cache}.ts`. 15+13 tests across the store and CRUD layer.

### [x] Task 2.3: Zustand UI store (transient, NOT persisted) (RED then GREEN)
- `useUiStore` for ephemeral state (sidebar open, last focused field, etc.)
- **Verify**: store is NOT in the Dexie schema
- Done: `src/stores/ui-store.ts` with sidebarOpen/lastFocusedField/toast; test explicitly asserts the store is NOT in `db.tables` map.

### [x] Task 2.4: Zustand sync store (status, lastSyncAt) (RED then GREEN)
- `useSyncStore` with `status: 'idle' | 'syncing' | 'success' | 'error'`, `lastSyncAt: ISO-8601 | null`
- Persists to Dexie `settings` table
- **Verify**: tests pass
- Done: `src/stores/sync-store.ts` with setStatus/setLastSyncAt/setConfigured; hydrate round-trip verified in `hydrate.spec.ts`.

### [x] Task 2.5: Hydration on app load (RED then GREEN)
- `hydrateStores()` reads from Dexie on app boot, populates Zustand stores
- **Verify**: test passes — Dexie is read once at boot, not on every render
- Done: `src/lib/persistence/hydrate.ts` + `serializer.ts` (strips transient Index fields per design.md §11). Test asserts `db.scenarios.toArray` is called exactly once during boot.

### [x] Task 2.6: Inflation store fix — `syncInflation(n)` MUST extend with `avgRateInput` (RED then GREEN)
- **🚨 CRITICAL FIX**: JSX's `syncInflation` only extended if `n > prev.length`, missing the case where years shrink and then re-grow with the wrong fill rate. Lock the invariant `inflation.length === years` at this layer.
- RED: scenario with `years=20, inflation.length=20`; call `setYears(25)`; assert `inflation.length === 25` AND new rows use `avgRateInput`, NOT 0
- RED: scenario with `years=20`; `setYears(15)`; assert `inflation.length === 15` (truncate, not extend with 0)
- GREEN: implement `syncInflation(n)` correctly
- **Verify**: regression tests pass — this is THE bug from explore §B
- Done: `src/lib/inflation/normalize.ts` — `syncInflation` extends with `avgRateInput` (not 0/undefined), truncates when shrinking, returns same reference on no-op. `updateInflationYear` and `applyAverageToEstimates` preserve the `real` flag. 9 regression tests cover extend/truncate/no-op, invariant length === n for n ∈ {1,5,10,30,60}, and `real` preservation across sync.

### [x] Task 2.7: REFACTOR pass
- Extract action helpers; reduce store boilerplate
- **Verify**: tests still pass
- Done: scenario-store delegates all inflation math to `@/lib/inflation/normalize`; serializer isolates the Index transient-field strip; CRUD layer separates `scenarios.ts` (active-record bookkeeping) from `fund-cache.ts` (TTL helper). No leftover boilerplate.

### PR 2 Gate

`pnpm vitest run` green (108/108); `pnpm typecheck` 0 errors; `pnpm lint` 0 errors / 0 warnings; `inflation.length === years` invariant enforced at the store boundary and covered by 6 dedicated regression tests; syncInflation/updateInflationYear/applyAverageToEstimates/setYears and all scenario CRUD actions all have unit coverage.

---

## PR 3 — RSC Shell + Ledger Panel

- **Scope**: Next.js App Router layout, locale routing, ledger panel (horizon, indices with phases, rate presets, read-only inflation grid)
- **Files**: `src/app/[locale]/{layout,page}.tsx`, `src/app/[locale]/offline/page.tsx`, `src/middleware.ts`, `next.config.ts` (redirects `/` → `/es`), `src/components/calculator-island.tsx`, `src/components/ledger/{Horizon,IndexCard,PhaseRow,InflationGrid,ScenarioList}.tsx`
- **Dependencies**: PR 2
- **Line estimate**: ~370
- **Test plan**: RTL for add/remove index, add/remove phase, year change auto-extends inflation, locale routing resolves `/` → `/es`

### Task 3.1: RSC layout + locale routing ✅
- `src/app/[locale]/layout.tsx` server component — loads fonts, renders `<html lang="es">`, wraps children in `<I18nProvider>`
- `src/middleware.ts` (or `next.config.ts` redirects) routes `/` → `/es`
- `generateStaticParams` returns `['es']`
- **Verify**: `/` redirects to `/es`; `/es` renders

### Task 3.2: Calculator island (client boundary) ✅
- `src/components/calculator-island.tsx` marked `"use client"` — single hydration boundary
- Imports scenario store, hydrates from Dexie on mount
- **Verify**: hydration visible in React DevTools; no scenario data on server

### Task 3.3: Horizon field + IndexCard + PhaseRow ✅
- Horizon: number input 1–60, calls `setYears` + `syncInflation`
- IndexCard: name (editable), capital initial (€), rate (%), rate preset chips, phase rows
- PhaseRow: from/to year pickers + monthly € input + delete button
- **Verify**: RTL — add index, add phase, delete phase, edit name, edit rate

### Task 3.4: Rate presets chips (MSCI World 8, S&P 500 9, Emergentes 6, Nasdaq 100 11) ✅
- Clicking a chip sets the index's rate
- **Verify**: RTL — click each chip, assert rate updates

### Task 3.5: Inflation grid (read-only here; editor is PR 5) ✅
- Display only — values from store
- **Verify**: renders the inflation array length equal to years

### Task 3.6: Accessibility primitives (IconButton aria-label enforced by TS) ✅
- All icon buttons have `aria-label` (TS enforces via IconButton wrapper)
- `:focus-visible` gold outline (`#C9A227`)
- **Verify**: TS compile fails if any IconButton lacks aria-label

### Task 3.7: REFACTOR pass ✅

### PR 3 Gate

`pnpm vitest run` green; manual visual check matches the JSX layout 1:1 (sidebar 360px + main 1fr, dark palette); `pnpm typecheck` clean; component tests cover add/remove index, add/remove phase, year change.

---

## PR 4 — Results + Chart + Breakdown

- **Scope**: hero cards, ComposedChart, breakdown table, year-by-year table, ChartTooltip (read-only from store)
- **Files**: `src/components/ledger/{HeroCards,ProjectionChart,BreakdownTable,YearlyTable}.tsx`, `src/components/ui/{NumberInput,TextInput}.tsx`
- **Dependencies**: PR 2, PR 3
- **Line estimate**: ~330
- **Test plan**: RTL renders with mocked engine output fixtures; tooltip formats EUR with `Intl.NumberFormat('es-ES', { maximumFractionDigits: 0 })`

### [x] Task 4.1: HeroCards (nominal gold + real teal) ✅
- Two cards side by side (responsive: stack under 780px)
- `aria-live="polite"` region for screen readers on engine re-run
- **Verify**: renders totals; accessible name on each card
- Done: `src/components/ledger/HeroCards.tsx` + 4 RTL tests. Cards use `role="region"` with `aria-label`, wrapped in `aria-live="polite"` + `aria-atomic="true"`.

### [x] Task 4.2: ProjectionChart (ComposedChart with gradient + dashed Aportado) ✅
- `Area dataKey="Nominal"` with gradient fill (gold→teal transparent)
- `Line dataKey="Aportado"` dashed gray
- `Line dataKey="Real"` teal solid
- `Line dataKey="Nominal"` gold solid
- X-axis: `Año N` (interval `Math.floor(years/8)`)
- Y-axis: `Math.round(v/1000) + 'k'`
- **Verify**: recharts renders; data array shape matches engine
- Done: `src/components/ledger/ProjectionChart.tsx` + 4 RTL tests. Uses recharts `ComposedChart` with SVG `<linearGradient>`.

### [x] Task 4.3: ChartTooltip with EUR formatting ✅
- Custom tooltip component: year label + each dataKey with `fmtEUR(value)`
- **Verify**: RTL — pass mock payload, assert rendered values
- Done: `src/components/ledger/ChartTooltip.tsx` + 4 RTL tests. Uses `Intl.NumberFormat('es-ES', { maximumFractionDigits: 0 })`.

### [x] Task 4.4: BreakdownTable per-index final ✅
- List of `{name, contributed, nominal}` per index
- Color swatch matches index color
- **Verify**: renders perIndexFinal array
- Done: `src/components/ledger/BreakdownTable.tsx` + 5 RTL tests. Color swatch via `data-color-swatch` span.

### [x] Task 4.5: YearlyTable with sticky header ✅
- Columns: Año / Aportado / Nominal / Real / Ganancia real
- `maxHeight: 320, overflowY: auto` scroll
- Sticky `<thead>` with `top: 0`
- **Verify**: RTL — scroll behavior, sticky header
- Done: `src/components/ledger/YearlyTable.tsx` + 6 RTL tests. Sticky header via inline `position: sticky; top: 0`.

### [x] Task 4.6: Aria-live region for hero numbers ✅
- Hero numbers wrapped in `<div aria-live="polite" aria-atomic="true">`
- **Verify**: axe-core finds no violations
- Done: Covered by HeroCards task 4.1 — wrapper div has `aria-live="polite"` and `aria-atomic="true"`.

### [x] Task 4.7: REFACTOR pass ✅
- Extracted shared `fmtEUR` formatter to `src/lib/format.ts` (used by HeroCards, ChartTooltip, BreakdownTable, YearlyTable).
- All components TS-strict, no `any`, ESLint clean.

### PR 4 Gate

`pnpm vitest run` green; manual — chart renders the seed default correctly; tooltip formats EUR; tables scroll correctly.

---

## PR 5 — Inflation Editor + Bug Fix Coverage

- **Scope**: editable inflation grid, real markers, average fill button
- **Files**: extension to `src/components/ledger/InflationGrid.tsx`, integration with `src/lib/inflation/store.ts`
- **Dependencies**: PR 3, PR 4
- **Line estimate**: ~200
- **Test plan**: store mutations covered; UI behavior covered; **regression test for the years-change bug**

### [x] Task 5.1: Inline edit per row → sets `real=true`
- Each inflation row is now editable
- On edit, dispatch `updateInflationYear(idx, val)` which sets `real: true`
- **Verify**: RTL — edit row, assert `real=true`

### [x] Task 5.2: "Aplicar a años sin dato real" button
- Global `avgRateInput` field
- Button dispatches `applyAverageToEstimates` which fills non-real rows from avg
- **Verify**: RTL — set avg, click button, assert non-real rows updated, real rows untouched

### [x] Task 5.3: Regression test for years-change path
- **🚨 Same fix as Task 2.6 but at the component level**: change years 20→25 in the UI, assert new rows use `avgRateInput`, NOT 0
- **Verify**: RTL — change years, observe new rows

### PR 5 Gate

`pnpm vitest run` green; manual — change years 20→25, observe new rows use avgRateInput; edit row, observe real=true marker; click "aplicar media", observe only non-real rows change.

---

## PR 6 — Fund Lookup Server Proxy + Dexie Cache

- **Scope**: API route handler, client wrapper, Dexie 30d TTL cache, 4-error UX
- **Files**: `src/app/api/funds/lookup/route.ts`, `src/lib/funds/{extract-json,lookup-client}.ts`, `src/components/ui/{IconButton,Toast,LiveRegion}.tsx`, `src/components/ledger/FundLookupPanel.tsx`
- **Dependencies**: PR 2, PR 3
- **Line estimate**: ~360
- **Test plan**: `msw` × 6 handlers (200, 503 missing key, 400 bad JSON, 502 non-2xx, 413 oversized name, 200 truncated); Dexie TTL freshness; in-flight dedupe; debounce

### [x] Task 6.1: API route handler — calls Anthropic, parses JSON, returns 4-shape
- `POST /api/funds/lookup` with `{ name: string }`
- Server reads `ANTHROPIC_API_KEY` from `process.env`; if missing, return 503 with `{ code: 'api_error', message: 'ANTHROPIC_API_KEY no configurada' }`
- Calls Anthropic API with the same prompt as JSX + `web_search_20250305` tool
- Returns `{ encontrado, nombre_oficial, anio_inicio_datos, rentabilidad_media_anual, fuente, nota }` on success
- Returns 200 with `{ code: 'truncated' | 'no_json' | 'bad_json' | 'api_error', message }` on failure
- **Verify**: msw tests for all 6 paths

### [x] Task 6.2: extractJsonObject helper (the brace-matching one from JSX) — port + unit test
- Pure function, NO Anthropic dependency
- Unit tests: well-formed JSON, truncated JSON, JSON with markdown fence, JSON with trailing garbage
- **Verify**: tests pass

### [x] Task 6.3: Client lookup wrapper — cache-first
- `lookupFundClient(name)` first checks Dexie cache (Task 6.4), then calls `/api/funds/lookup`
- Returns `Result<{ encontrado, ... } | { code: error }>`
- **Verify**: msw test for cache hit (no network call) and cache miss (network call)

### [x] Task 6.4: Dexie fundCache table (30d TTL)
- Add `fundCache` table to Dexie schema (created in PR 2, populated here)
- Key: normalized query string (lowercase, trim)
- Value: `{ result: {...}, cachedAt: ISO-8601 }`
- TTL: 30 days; expired entries pruned on access
- **Verify**: cache hit returns within 1ms; expired cache misses

### [x] Task 6.5: 4-error UX
- `truncated`: "La búsqueda necesitó más pasos de los que caben en una respuesta..."
- `no_json`: "No se ha podido interpretar la respuesta..."
- `bad_json`: "La respuesta llegó incompleta..."
- `api_error`: "No se pudo contactar con el servicio de análisis..."
- Each shown in a Toast or LiveRegion with retry button
- **Verify**: RTL — mock each error code, assert correct message

### [x] Task 6.6: Disable button if `ANTHROPIC_API_KEY` not configured
- Server tells client whether the key is configured (in `/api/health` or in the route's 503 response)
- Client hides/disables the search button if not configured
- **Verify**: RTL — no key → button disabled with hint

### [x] Task 6.7: 1s client-side debounce on the search button
- Prevent rapid clicks from spamming Anthropic
- **Verify**: RTL — click rapidly, assert only one request

### [x] Task 6.8: REFACTOR pass

### PR 6 Gate

`pnpm vitest run` green; manual — search "Vanguard Global Stock Index" → cache miss → API → result populates name + rate + analysis box. Manual — search again → cache hit, no network. Manual — simulate each of the 4 errors. **Verify NO `api.anthropic.com` call from client bundle** (`grep -r "api.anthropic.com" .next/static/` should return nothing).

---

## PR 7 — Cloud Sync

- **Scope**: Supabase client (env-gated), push/pull with LWW, sync status UI, conflict toast
- **Files**: `src/lib/supabase/{client,sync}.ts`, `src/components/ledger/SyncPanel.tsx`, `supabase/migrations/0001_init.sql`
- **Dependencies**: PR 2
- **Line estimate**: ~290
- **Test plan**: mocked Supabase client (`vi.mock`), LWW resolution tested for both branches, conflict toast

### [x] Task 7.1: Supabase client — env-gated
- Already created in Phase 0; verify and harden
- Returns `null` if env vars missing
- **Verify**: no errors when env missing

### [x] Task 7.2: Anonymous auth bootstrap — `settings.userId` from `crypto.randomUUID()`
- On first run, generate UUID v4 and persist to Dexie `settings.userId`
- Reuse on subsequent runs
- **Verify**: stable UUID across reloads

### [x] Task 7.3: Push scenario to Supabase
- `pushScenario(scenario)` upserts to `scenarios` table with client-supplied `id`
- Server trigger sets `updated_at = now()`
- **Verify**: mock test — push succeeds, trigger fires (verified by `updated_at` change)

### [x] Task 7.4: Pull scenarios from Supabase
- `pullScenarios()` fetches all rows for current `user_id`
- Sorted by `updated_at desc`
- **Verify**: mock test — pull returns expected shape

### [x] Task 7.5: LWW resolver using server `updated_at`
- For each remote scenario, compare with local by `updated_at`
- Newer wins
- Ties: local wins (deterministic)
- **Verify**: tests for both branches (local newer → keep local; remote newer → overwrite)

### [x] Task 7.6: Conflict toast on losing-device overwrite
- When LWW overwrites local changes, show toast "Tus cambios fueron sobrescritos por otro dispositivo"
- Toast has action to view the latest
- **Verify**: RTL — simulate conflict, assert toast

### [x] Task 7.7: SyncStatus UI (idle/syncing/success/error)
- Button "Sincronizar" + status indicator
- Hidden entirely (not disabled) when env vars missing
- **Verify**: RTL — click sync, assert status transitions

### [x] Task 7.8: REFACTOR pass

### PR 7 Gate

`pnpm vitest run` green; manual — with env vars → push → delete local → pull → restored. Without env vars → UI hides Sync, no errors. LWW test — simulate concurrent edits, verify correct winner + toast.

---

## PR 8 — Multi-Scenario CRUD UI + CSV/JSON Export

- **Scope**: scenario list/detail pages, create/rename/duplicate/delete/setActive, CSV + JSON export
- **Files**: `src/components/ledger/ScenarioList.tsx` (extend from PR 3), `src/lib/export/{csv,json}.ts`, `src/components/ledger/ExportMenu.tsx`, `src/app/[locale]/scenarios/page.tsx`, `src/app/[locale]/scenarios/[id]/page.tsx`
- **Dependencies**: PR 2, PR 3, PR 4
- **Line estimate**: ~260
- **⚠️ Split risk**: if reviewers ask, split into 8a (CRUD) + 8b (export). The cut is clean.
- **Test plan**: CRUD round-trip in Dexie, CSV uses es-ES separators, JSON round-trip preserves `schemaVersion`

### Task 8.1: ScenarioList (in-page list of all scenarios + active marker)
- **Verify**: RTL — render with 3 scenarios, assert active marker on one

### Task 8.2: ScenarioCard with rename/duplicate/delete actions
- **Verify**: RTL — rename, duplicate (assert new id), delete (with confirm)

### Task 8.3: ScenarioForm (create new)
- Name input + initial config (years, indices seed)
- **Verify**: RTL — create scenario, assert it's added to store

### Task 8.4: setActive scenario logic
- Click scenario → setActive + navigate to detail
- Only one active at a time
- **Verify**: RTL — setActive, assert previous active is unset

### Task 8.5: CSV export with metadata header + EUR-formatted comma-decimal
- Header rows: `# Scenario: <name>`, `# Years: <years>`, `# Exported: <ISO-8601>`
- Body: `Año,Aportado,Nominal,Real,GananciaReal`
- Values: comma-decimal (`123.45,67`), EUR formatting
- Filename: `<scenario-slug>-<YYYYMMDD>.csv`
- **Verify**: parse exported CSV, assert values match engine output within rounding

### Task 8.6: JSON export with `schemaVersion` + analysis snapshot
- Full scenario: `id`, `name`, `years`, `indices`, `phases`, `inflation`, `engineResult`, `exportedAt`, `schemaVersion: 1`
- Filename: `<scenario-slug>-<YYYYMMDD>.json`
- **Verify**: JSON.parse round-trip

### Task 8.7: JSON import round-trip test
- Import validates `schemaVersion`; rejects unknown versions with clear error
- Round-trip preserves scenario within ±1 EUR
- **Verify**: export → import → deep equal within tolerance

### Task 8.8: REFACTOR pass

### PR 8 Gate

`pnpm vitest run` green; manual — create scenario → switch active → export CSV → export JSON → re-import → matches original within ±1 EUR.

---

## PR 9 — PWA Shell

- **Scope**: Serwist service worker verification, manifest, icons, offline fallback, install UX
- **Files**: `src/app/sw.ts` (extend), `src/app/manifest.ts` (extend), `public/icons/{192,512,512-maskable,apple-touch}.png`, `public/offline.html`, `src/components/ui/InstallBanner.tsx`
- **Dependencies**: Phase 0
- **Line estimate**: ~250
- **Test plan**: build emits `sw.js` + `manifest.webmanifest`; Lighthouse PWA ≥ 90

### Task 9.1: Verify Serwist config from Phase 0 is correct
- Confirm `next.config.ts` wraps correctly
- Confirm `pnpm build` produces `public/sw.js` AND `public/sw.js.map`
- **Verify**: file exists, contains precache manifest

### Task 9.2: Generate PWA icons (192, 512, 512-maskable, apple-touch)
- Use ImageMagick (or Sharp script) to generate from a base SVG/logo
- Add `apple-touch-icon` (180×180)
- **Verify**: files exist; manifest references them; Lighthouse "icon" check passes

### Task 9.3: manifest.ts with theme_color, start_url, scope, icons
- Verify Phase 0 manifest is complete
- Add `categories`, `description`, `lang: 'es-ES'`
- **Verify**: manifest validates

### Task 9.4: Cache strategies — precache shell, CacheFirst static, NetworkFirst API
- SW precache: `_next/static/*`, `manifest.webmanifest`, icons
- Runtime CacheFirst: `/icons/*`, `/_next/static/*`
- Runtime NetworkFirst: `/api/*` (5-min cap)
- **Verify**: inspect SW source; manual — offline reload, app shell loads

### Task 9.5: `beforeinstallprompt` UX
- `InstallBanner` listens for event, shows banner with Install + Dismiss
- Dismiss persists for 30 days in localStorage
- **Verify**: RTL — simulate event, assert banner renders; click Dismiss, assert hidden

### Task 9.6: iOS Safari detection + manual install instructions
- UA sniff `iPhone|iPad|iPod` + not Chrome iOS
- Show "Para instalar: toca Compartir → Añadir a pantalla de inicio"
- **Verify**: RTL — mock UA, assert hint renders

### Task 9.7: Offline fallback page at `/[locale]/offline`
- Dark page, "¿Sin conexión? Tus datos están guardados localmente."
- Link to `/es` (will likely also fail offline; that's OK)
- **Verify**: manual — go offline, navigate to uncached route, fallback renders

### Task 9.8: REFACTOR pass

### PR 9 Gate

`pnpm build` emits `sw.js` + `manifest.webmanifest`. Lighthouse PWA audit ≥ 90. Manual — disconnect network → app still loads from cache.

---

## PR 10 — Accessibility Pass

- **Scope**: WCAG AA compliance — contrast bump, ARIA, focus rings, semantic HTML, live regions, reduced-motion
- **Files**: touches `src/components/**`, `src/styles/tokens.css`
- **Dependencies**: PR 3 through PR 9
- **Line estimate**: ~180
- **Test plan**: axe-core per component, keyboard-only flow, screen-reader spot-check via `getByRole`

### Task 10.1: Bump muted label color `#6B7684` → `#8A959E` (≥4.5:1 contrast)
- Update `tokens.css` `--muted` value
- Replace every hardcoded `#6B7684` in components
- **Verify**: axe-core finds no contrast violations; visual diff acceptable

### Task 10.2: Audit all IconButton `aria-label`s (TS already enforces from Phase 0)
- Grep for IconButton usages; assert every one has aria-label
- **Verify**: TS compile is the gate

### Task 10.3: Audit `:focus-visible` gold outlines across all interactive elements
- Add a global `:focus-visible { outline: 2px solid var(--gold-focus); outline-offset: 2px; }` to `globals.css`
- Verify no `outline: none` without a replacement
- **Verify**: keyboard-only tab through every panel, focus visible everywhere

### Task 10.4: Heading hierarchy h1 → h2 → h3 (no skips)
- Audit pages and components; fix any h1→h3 skips
- **Verify**: axe-core heading-order check

### Task 10.5: aria-live regions for sync status and fund-lookup errors
- `SyncStatus` wraps in `aria-live="polite"`
- `Toast` for errors uses `aria-live="assertive"`
- **Verify**: RTL — mock status change, assert aria-live attribute

### Task 10.6: `prefers-reduced-motion` respected in chart animations
- Recharts animations disabled when `prefers-reduced-motion: reduce`
- **Verify**: RTL — mock matchMedia, assert no animation

### Task 10.7: Keyboard navigation smoke test
- Tab order: horizon → each index → each phase → inflation grid → fund lookup → sync
- All reachable, focus visible, enter/space activates
- **Verify**: RTL — `userEvent.tab()` walks all elements

### Task 10.8: REFACTOR pass

### PR 10 Gate

`pnpm vitest run` green; axe-core 0 violations across all pages; Lighthouse Accessibility ≥ 95; keyboard-only navigation works end-to-end.

---

## Cumulative Estimate

| # | Scope | Target LOC | Cumulative | Risk | Depends on |
|---|---|---|---|---|---|
| Phase 0 | Scaffold | ~600 | — | **High** (Serwist) | — |
| P1 | Types + Engine + goldens | ~280 | 280 | Low | Phase 0 |
| P2 | Dexie + Zustand + inflation fix | ~340 | 620 | Low | P1 |
| P3 | RSC shell + ledger panel | ~370 | 990 | Low | P2 |
| P4 | Results + Chart + Breakdown | ~330 | 1320 | Low | P2, P3 |
| P5 | Inflation editor | ~200 | 1520 | Low | P3, P4 |
| P6 | Fund lookup proxy + cache | ~360 | 1880 | Medium (Anthropic) | P2, P3 |
| P7 | Cloud sync | ~290 | 2170 | Medium (Supabase) | P2 |
| P8 | Scenario CRUD + export | ~260 | 2430 | Low | P2, P3, P4 |
| P9 | PWA shell | ~250 | 2680 | Medium (Serwist prod) | Phase 0 |
| P10 | Accessibility | ~180 | 2860 | Low | P3..P9 |

**Total**: ~2860 lines of production + ~1100 of tests across 10 PRs (plus Phase 0 scaffold ~600).

**No PR exceeds the 400-line budget.** PR 8 has the only reasonable split risk; flag in review.

---

## Forecast for orchestrator

- **Chained PRs recommended**: **YES** (10 PRs over Phase 0 = 11 work units). User preflight = `ask-always` PR strategy.
- **400-line budget risk**: **LOW** (max PR is P3 at ~370)
- **Decision needed before apply**: **YES** — chain strategy choice.

## Chain strategy options

When delegating to `sdd-apply`, the orchestrator should ask the user which chain strategy:

- **`stacked-to-main`** — Each PR merges to main in order. Fast iteration, fix on the go. Best for speed-first teams and independent slices. Recommended for this project since P1→P3 are linearly dependent and P4-P10 are pure aggregation.
- **`feature-branch-chain`** — A tracker branch (e.g. `feat/calculadora-inversion-pwa`) accumulates the integration; PR #1 targets the tracker, later child PRs target the previous PR's branch. Best for rollback control and coordinated releases. Review diffs stay focused on each slice.

## Out-of-scope reminders (do NOT task these)

- Multi-currency / FX / World Bank CPI / Twelve Data
- i18n EN (locale routing is ready, copy is es only)
- Lump-sum, decumulation, tax/fees
- E2E tests, visual regression, push notifications
- Auto-sync (manual button only v1)
- Supabase Auth (anonymous UUID v1)
- Per-field diff / vector clocks
