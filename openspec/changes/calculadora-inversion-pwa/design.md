# Design: Calculadora de Inversión PWA

> **Pass 2 complete** — sections 1–12. Pass 2 added §9 golden values (locked canonical
> `decimal.js` snapshot of the JSX default seed at 234206.60 / 134814.57 / 103000.00 EUR),
> §10 test strategy (Vitest 3 + RTL + msw, 100% engine coverage, no E2E), §11 PR strategy
> (10 work units, only P8 borderline at the 400-line budget), §12 all 4 prior open questions
> closed and zero new blockers.
>
> Source of truth for behavior: `calculadora-inversion.jsx` (791 lines). Specs: `./specs/<capability>/spec.md` (12).

---

## 1. Architecture Overview

Local-first SPA rendered by Next.js 15 App Router. The server does three things only: serve the
precachable HTML shell, hold `ANTHROPIC_API_KEY` behind one route handler, and nothing else. All
state, math, and persistence are client-side. Supabase is an optional, env-gated sidecar.

```
┌─ SERVER (Node runtime) ──────────────────────────────────────────────┐
│  app/[locale]/layout.tsx     RSC — fonts, tokens.css, <html lang>     │
│  app/[locale]/page.tsx       RSC shell — static frame, zero state     │
│  app/api/funds/lookup/route.ts   ONLY holder of ANTHROPIC_API_KEY     │
│  app/manifest.ts             manifest.webmanifest                     │
│  app/sw.ts                   Serwist source → public/sw.js at build   │
└──────────────────────────┬───────────────────────────────────────────┘
                           │ RSC payload (no scenario data)
┌──────────────────────────▼─── CLIENT ────────────────────────────────┐
│  <CalculatorIsland/>  "use client" — the single hydration boundary    │
│         │                                                             │
│    Zustand stores ── scenarioStore | uiStore | syncStore              │
│         │                                                             │
│    ┌────▼──────────┐   pure, no IO   ┌──────────────────────┐        │
│    │ lib/simulation│◄────────────────│ engine.ts (decimal)  │        │
│    └────┬──────────┘                 └──────────────────────┘        │
│         │ persist (debounced)                                         │
│    ┌────▼──────────┐        ┌──────────────┐                          │
│    │ Dexie (IDB)   │◄──────►│ Supabase JS  │ (optional, manual)       │
│    │ durable cache │  LWW   └──────────────┘                          │
│    └───────────────┘                                                  │
└───────────────────────────────────────────────────────────────────────┘
```

**Module boundaries (import direction is one-way, enforced by review):**

`types` ← `engine` ← `stores` ← `components`, and `stores` → `db` → `supabase`.
The engine imports nothing but `types` and `decimal.js`. Components never import `db` directly.

**Request lifecycle:** cold nav → SW checks precache → RSC shell paints (no data) → island hydrates
→ Dexie read → store rehydrates → engine runs → chart paints. Only `/api/funds/lookup` ever
performs a server round-trip after boot; everything else is offline-capable by construction.

---

## 2. Locked Decisions

### D1 — State: Zustand, not Context/Redux/Jotai
**Choice**: three flat Zustand stores (`scenario`, `ui`, `sync`) with `subscribeWithSelector`.
**Rejected**: React Context (rerenders the whole island on every keystroke of a `monthly` field);
Redux Toolkit (boilerplate disproportionate to ~8 actions); Jotai (atom-per-field explodes for
nested `indices[].phases[]`).
**Why**: selector subscriptions keep a 20×12 inflation grid from rerendering when one cell changes,
and the store lives outside React so `db` and `sync` can read it without hooks.

### D2 — Money math: decimal.js at 20 digits, `number` only at the boundary
**Choice**: every EUR amount, rate, and inflation factor is a `Decimal` inside the engine.
`Decimal.set({ precision: 20 })` once, at module load of `engine.ts`.
**Rejected**: native `float64` (the JSX reference drifts — this is the bug we are fixing, not
replicating); integer cents (breaks on `(1+r)^(1/12)`, which is irrational); `big.js` (no `pow`
with fractional exponent).
**Why**: `monthlyReturn = (1+annual/100)^(1/12)-1` compounds 720 times over a 60y horizon; float
error accumulates visibly. Golden values are computed from decimal.js, **not** from the JSX.
**Consequence**: goldens will NOT match the JSX to the cent. That is intentional and must be stated
in the golden-value task (pass 2).

### D3 — Persistence: Dexie 4 as system of record, Supabase as replica
**Choice**: Dexie is authoritative. Writes go to the store → debounced (400ms) → Dexie. Supabase is
written only on explicit user action.
**Rejected**: `localStorage` (5MB cap, sync-blocking, no indices); Supabase-first (breaks the
offline requirement); raw IndexedDB (no schema versioning, verbose).
**Why**: the app must be fully usable with zero network and zero env vars. Anything that makes the
cloud load-bearing violates `pwa-shell`'s "calculator stays available offline" requirement.

### D4 — PWA: Serwist (`@serwist/next`), injectManifest strategy
**Choice**: `src/app/sw.ts` compiled to `public/sw.js` by the Next plugin; auto-registration.
**Rejected**: `next-pwa` (unmaintained, no Next 15 App Router support); hand-written SW (no
precache manifest, so shell revving becomes manual); no SW at all (fails Lighthouse PWA ≥ 90).
**Why**: Serwist is the only actively maintained Workbox successor with a Next 15 plugin.
**Risk**: this is the single highest-risk dependency — Phase 0 must prove `pnpm build` emits
`sw.js` before any capability work starts (see proposal, Phase 0 Prerequisite).

### D5 — Locale: `[locale]` segment, hardcoded `es`, middleware-ready
**Choice**: routes live under `app/[locale]/`; `generateStaticParams` returns `['es']`; `/` → `/es`
redirect via `next.config.ts` redirects (not middleware, in v1).
**Rejected**: no locale segment (a later EN addition would move every route and break `start_url`,
scope, and every bookmarked URL); `next-intl` now (ships an unused runtime for one locale).
**Why**: the segment is the expensive part to retrofit; the message catalog is not. Copy stays
inline in es-ES. Manifest `start_url`/`scope` are already `/es`, so the shape is locked today.

### D6 — Auth: anonymous client-generated UUID, no Supabase Auth
**Choice**: `settings.userId` is a `crypto.randomUUID()` persisted in Dexie; cross-device sync is
manual UUID copy-paste, surfaced in a help tooltip.
**Rejected**: Supabase Auth magic link (adds email capture, an auth callback route, and a session
refresh path for a single-user calculator); no identity at all (all rows in one bucket).
**Why**: matches `cloud-sync` v1 scope. **Security note**: the UUID is a bearer secret — anyone who
learns it can read that user's scenarios. Documented, accepted for v1, superseded by Auth in v2.

### D7 — Conflict resolution: LWW on server `now()`, whole-scenario replace
**Choice**: a `BEFORE INSERT OR UPDATE` trigger sets `updated_at := now()`. The client cannot write
the column. Merge compares server `updated_at` vs local `updatedAt`; later wins; loser gets a toast.
**Rejected**: client timestamps (clock skew between two devices silently corrupts the ordering —
this is why `config.yaml` deferred LWW to design); per-field diff / vector clocks (needs a change
log the data model explicitly excludes); CRDT (disproportionate).
**Why**: one authoritative clock makes LWW actually correct. The cost is that a genuine concurrent
edit loses data — mitigated only by the toast, which is honest rather than silent.
**Accepted loss**: two devices editing the same scenario offline → one side's edits are discarded.

### D8 — Cache layering: Dexie durable, SW transient (never the reverse)
**Choice**: fund lookups are cached in Dexie (30d TTL, app-controlled). The service worker
network-firsts `/api/funds/lookup` with a 5s timeout purely to stop a slow Anthropic call from
hanging the tab. The SW cache is a latency shim, never a correctness dependency.
**Rejected**: SW-only caching (Cache Storage is evictable by Safari without warning and has no TTL
semantics, so a 30-day policy is unexpressible); Dexie-only (a 30s Anthropic hang freezes the UI).
**Why**: the two caches answer different questions — "do I already know this fund?" (Dexie) vs
"is the network worth waiting for?" (SW). See §6 for the resolution order.

### D9 — Branded ID types over bare `string`
**Choice**: `type ScenarioId = string & { readonly __brand: 'ScenarioId' }` (+ `IndexId`, `PhaseId`,
`UserId`), constructed only through `asScenarioId()` helpers.
**Rejected**: bare `string` (the codebase passes 4 different ID kinds through nested `map` callbacks
over `indices[].phases[]` — transposition is a realistic bug); runtime classes (breaks structured
clone into IndexedDB and JSON export).
**Why**: zero runtime cost, and `tsc --strict` catches the transposition at the exact call site.

### D10 — Testing: Vitest 3 + Testing Library, jsdom, msw for the proxy
**Choice**: engine tested as pure functions (100% coverage, no DOM); stores tested headless;
components via `@testing-library/react`; the route handler via `msw` intercepting Anthropic.
**Rejected**: Jest (slower, needs separate ESM/TS config against a Vite-less Next 15 setup);
Playwright E2E (explicitly out of scope per proposal); `fake-indexeddb` avoided where a store-level
seam suffices.
**Why**: the risk is concentrated in pure math and one HTTP boundary — both cheap to test without a
browser. `strict_tdd: true` in `config.yaml`, so RED tests precede every production change.

---

## 3. Module Structure

```
src/
├── app/
│   ├── [locale]/
│   │   ├── layout.tsx              RSC root — fonts, tokens.css, <html lang="es">
│   │   ├── page.tsx                RSC shell — renders <CalculatorIsland/>, no state
│   │   └── offline/page.tsx        Offline route (mirrors public/offline.html)
│   ├── api/funds/lookup/route.ts   POST proxy — the ONLY reader of ANTHROPIC_API_KEY
│   ├── manifest.ts                 Typed manifest.webmanifest (name, icons, /es scope)
│   └── sw.ts                       Serwist SW source — precache + runtime strategies
├── lib/
│   ├── simulation/
│   │   ├── types.ts                Canonical domain types + branded IDs (§5)
│   │   ├── engine.ts               Pure projection — decimal.js, zero IO
│   │   ├── validate.ts             Input guards → EngineInputError, no throws
│   │   └── format.ts               fmtEUR(), toChartNumber() — the display boundary
│   ├── db/
│   │   ├── dexie.ts                Dexie schema v1: scenarios, fundCache, settings
│   │   ├── scenarios.ts            Scenario CRUD + syncStatus transitions
│   │   └── fund-cache.ts           get/put with 30d TTL freshness check
│   ├── supabase/
│   │   ├── client.ts               Lazy client; returns null when env vars absent
│   │   └── sync.ts                 push()/pull() + LWW merge (§4.3)
│   ├── funds/
│   │   ├── extract-json.ts         extractJsonObject() brace matcher (fence-stripping)
│   │   └── lookup-client.ts        Dexie-first, in-flight dedupe, debounce gate
│   └── export/
│       ├── csv.ts                  Year-by-year table → CSV (es-ES separators)
│       └── json.ts                 Scenario ↔ JSON, schemaVersion round-trip
├── stores/
│   ├── scenario-store.ts           Active scenario, indices, phases, inflation, CRUD
│   ├── ui-store.ts                 Panel/toast/install-prompt/transient lookup state
│   └── sync-store.ts               isConfigured, status: idle|syncing|success|error
├── components/
│   ├── calculator-island.tsx       "use client" — the single hydration boundary
│   ├── ledger/                     Horizon, IndexCard, PhaseRow, InflationGrid,
│   │                               HeroCards, ProjectionChart, BreakdownTable,
│   │                               YearlyTable, ScenarioList, SyncPanel,
│   │                               ExportMenu, InstallBanner  (12 files)
│   └── ui/                         NumberInput, TextInput, IconButton, Toast,
│                                   LiveRegion  (accessible primitives)
└── styles/tokens.css               CSS custom properties — palette + type scale

public/          icons/{192,512,512-maskable,apple-touch}.png · offline.html
tests/           engine goldens, store specs, msw handlers  (detailed in pass 2)
.env.example     ANTHROPIC_API_KEY, NEXT_PUBLIC_SUPABASE_URL, ..._ANON_KEY
```

---

## 4. Sequence Diagrams

### 4.1 App boot (cold, offline-capable)

```
Browser        SW           RSC shell     Island      Dexie      Store      Engine
  │ GET /es     │               │            │          │          │          │
  ├────────────►│ precache hit? │            │          │          │          │
  │             ├── yes ───────►│            │          │          │          │
  │             ├── no ────────► network (5s timeout, fallback cache)          │
  │◄── HTML ────┤               │            │          │          │          │
  │  paint frame (no numbers — avoids hydration mismatch)                      │
  ├─────────── hydrate ────────────────────► │          │          │          │
  │                                          ├─ open ──►│          │          │
  │                                          │◄ scenarios, settings │          │
  │                                          ├─ rehydrate ────────► │          │
  │                                          │          │  no rows? seed default│
  │                                          │          │  (2 indices, 20y, 2.8%)│
  │                                          ├─ run ─────────────────────────►│
  │                                          │◄─────── EngineResult ──────────┤
  │◄──────────── chart + hero cards paint ───┤          │          │          │
```
Note: the RSC shell renders **zero** scenario values. All numbers appear post-hydration, which is
why no hydration mismatch is possible even though Dexie is client-only.

### 4.2 Fund lookup (Dexie-first, server proxy)

```
IndexCard    lookup-client   Dexie      SW        route.ts     Anthropic
  │ "Buscar"     │            │          │            │            │
  ├─ debounce ≥1s, non-empty, not in-flight ──────────┤            │
  ├─────────────►│ get(key = name.trim().toLowerCase())│            │
  │              ├───────────►│            │          │            │
  │              │◄─ fresh (< 30d)? ──── YES ─────────────────────► return, no network
  │              │◄─ stale/miss ─────── NO            │            │
  │              ├─ POST /api/funds/lookup ──────────►│            │
  │              │                        │ NetworkFirst 5s        │
  │              │                        ├───────────►│ key set?  │
  │              │                        │            ├─ no → 503 not_configured
  │              │                        │            ├─ yes ────►│ (name ≤ 200 chars)
  │              │                        │            │◄─ text ───┤
  │              │                        │            ├ extractJsonObject()
  │              │                        │            │  null + max_tokens → truncated
  │              │                        │            │  null            → no_json
  │              │                        │            │  parse fail      → bad_json
  │              │                        │            │  non-2xx / throw → api_error
  │              │◄─── { ok, data | error } ──────────┤            │
  │              ├─ ok → put(fetchedAt = now) ─►Dexie  │            │
  │◄─ analysis | analysisError (es-ES copy) ─┤         │            │
```

### 4.3 Supabase sync (manual push / pull + LWW)

```
SyncPanel   sync.ts    Dexie    Supabase(PostgREST)   trigger
  │ "Subir"   │          │              │                │
  ├──────────►│ where syncStatus='dirty'│                │
  │           ├─────────►│              │                │
  │           ├─ upsert { id, user_id, schema_version, name, payload } ─►│
  │           │          │              ├─ BEFORE INS/UPD: updated_at := now()
  │           │          │              │◄───────────────┤
  │           │◄─ .select().single() → server updated_at │
  │           ├─ write back updatedAt, syncStatus='synced'│
  │◄─ status: success (auto → idle 3s) ──┤               │
  │
  │ "Traer"   │          │              │                │
  ├──────────►├─ select * where user_id = settings.userId ►│
  │           │◄─ rows ──┤              │                │
  │           │ per row:  local missing        → insert local
  │           │           server.updated_at > local.updatedAt → overwrite local
  │           │             toast "Cambios locales sobrescritos por la nube en <n>"
  │           │           local.updatedAt > server.updated_at → re-push local
  │           │             toast "Versión local restaurada en <n>"
  │           │           schemaVersion mismatch → keep local, do NOT push
  │◄─ status ─┤
```
The client never writes `updated_at`; it only reads it back. That single rule is what makes LWW
comparable across devices with skewed clocks.

### 4.4 Service worker boot & update

```
Page load ──► Serwist auto-register ──► install: precache shell (/es, _next/static, icons, offline)
                                          │
                                        activate: delete stale cache versions
                                          │
                       new SW deployed ──► waiting  ──► onNeedRefresh
                                                           │
                            Toast "Nueva versión disponible"
                              ├─ "Actualizar" → messageSkipWaiting() → controllerchange → reload
                              └─ "Después"    → dismiss for this session only

Strategies: _next/static → CacheFirst 1y · /es shell → NetworkFirst 5s
            /api/funds/lookup → NetworkFirst 5s · other same-origin GET → SWR 24h
Nav fails offline & not precached → serve /offline.html ("Sin conexión" + "Reintentar")
```

### 4.5 Year change → inflation extend (the JSX bug fix)

```
HorizonInput   scenario-store           inflation[]           Engine
  │ years 20→25   │                          │                  │
  ├──────────────►│ setYears(25)             │                  │
  │               ├─ len 20 < 25: APPEND years 21..25            │
  │               │    { year, rate: avgRateInput, real: false } │
  │               │    ▲ THE FIX — the JSX left these undefined, │
  │               │      producing NaN cumInflation silently.    │
  │               ├─ len > years: TRUNCATE tail (drop 26..n)     │
  │               │    real:true rows are dropped too — accepted,│
  │               │    the user shortened the horizon explicitly.│
  │               ├─ debounce 400ms ─► Dexie, syncStatus='dirty' │
  │               ├─ run ──────────────────────────────────────►│
  │               │   invariant: inflation.length === years, so  │
  │               │   inflation_year_mismatch is unreachable from│
  │               │   the UI — it only guards programmatic input.│
  │◄─ rerender ───┤◄──────────── EngineResult ───────────────────┤
```

---

## 5. Engine Contract

```ts
// src/lib/simulation/types.ts (excerpt) — the engine's public surface
export type ScenarioId = string & { readonly __brand: 'ScenarioId' };
export type IndexId    = string & { readonly __brand: 'IndexId' };

export interface Phase        { id: PhaseId; from: number; to: number; monthly: number }
export interface EngineIndex  { id: IndexId; name: string; color: string;
                                initial: number; rate: number; phases: Phase[] }
export interface InflationRow { year: number; rate: number; real: boolean }

export interface EngineInput {
  years: number;                 // 1..60 inclusive
  indices: EngineIndex[];        // may be empty → zero totals
  inflation: InflationRow[];     // length MUST equal `years`
}

export interface YearlyRow {
  year: number; nominal: number; real: number; contributed: number; gainReal: number;
}
export interface PerIndexFinal {
  id: IndexId; name: string; color: string; nominal: number; contributed: number;
}
export interface EngineResult {
  yearly: YearlyRow[];           // length === years
  totals: YearlyRow;             // === yearly[years - 1]
  perIndexFinal: PerIndexFinal[]; // one per input index, input order preserved
}

export type EngineInputErrorReason =
  | 'years_out_of_range' | 'inflation_year_mismatch'
  | 'overlapping_phases' | 'nan_input';
export interface EngineInputError {
  reason: EngineInputErrorReason;
  field?: string;                // e.g. 'rate'
  indexId?: IndexId;             // which index failed, when applicable
  message: string;               // es-ES, surfaceable directly in the UI
}

export type EngineOutcome =
  | { ok: true;  result: EngineResult }
  | { ok: false; error: EngineInputError };

export function runEngine(input: EngineInput): EngineOutcome;  // never throws
```
`runEngine` is total: malformed input returns `ok: false`, never `NaN` and never an exception.
Warn-only cases (`from > to`, negative `monthly`) proceed and emit `console.warn`.

---

## 6. Cache Contract

Two caches, two questions, one resolution order. **Dexie is durable and authoritative; the SW cache
is transient and advisory.**

| | Dexie `fundCache` | SW Cache Storage |
|---|---|---|
| Question answered | "Do I already know this fund?" | "Is the network worth waiting for?" |
| Lifetime | 30 days, app-enforced via `fetchedAt` | Evictable by the browser at any time |
| Authority | Yes — a fresh hit skips the network | No — never satisfies a correctness rule |
| Key | `fundName.trim().toLowerCase()` | Request URL |
| Eviction | Explicit TTL check on read | Browser storage pressure (Safari is aggressive) |

**Resolution order for a lookup:** Dexie fresh → return, no network at all. Dexie stale/miss →
`fetch` → SW NetworkFirst (5s) → on success write Dexie and update `fetchedAt`; on SW timeout the
client receives `api_error` and Dexie is left untouched (a stale entry is preferable to a wrong one).

**Invariants:** the SW MUST NOT be the sole source of a fund result — losing Cache Storage costs one
network call, never data. Only `ok: true` responses are cached, in either layer. `fundCache` is
Dexie-only: it is never pushed to Supabase and never appears in JSON export.

---

## 7. Supabase Schema

```sql
create table if not exists public.scenarios (
  id             uuid        primary key,          -- client-generated, matches Dexie id
  user_id        uuid        not null,             -- anonymous UUID from settings.userId
  schema_version integer     not null default 1,
  name           text        not null,
  payload        jsonb       not null,             -- opaque: years, indices, inflation
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create index if not exists scenarios_user_updated_idx
  on public.scenarios (user_id, updated_at desc);

-- Server owns both timestamps. The client cannot write them; LWW depends on this.
create or replace function public.set_timestamps() returns trigger
language plpgsql as $$
begin
  if (tg_op = 'INSERT') then
    new.created_at := now();
  else
    new.created_at := old.created_at;             -- created_at is immutable
  end if;
  new.updated_at := now();
  return new;
end;
$$;

create trigger scenarios_set_timestamps
  before insert or update on public.scenarios
  for each row execute function public.set_timestamps();

-- RLS enabled with an explicitly permissive policy (see deviation note below).
alter table public.scenarios enable row level security;
create policy scenarios_anon_all on public.scenarios
  for all to anon using (true) with check (true);
-- v2 (with Supabase Auth): replace the policy above with
--   using (auth.uid() = user_id) with check (auth.uid() = user_id);
```

**Deviation from `cloud-sync` spec (recorded, not silent):** the spec's edge-case note says "v1 runs
with RLS disabled". This design enables RLS with a permissive `anon` policy instead. It is
functionally identical, but it makes the exposure explicit in the schema and reduces the v2 upgrade
to a one-line policy swap. **The exposure is real either way**: with no auth, anyone holding the
public anon key can read any row whose `user_id` they know. `user_id` is therefore a bearer secret
(see D6). This is accepted for v1 and MUST be closed by Supabase Auth in v2.

---

## 8. Open Questions — Resolved

| # | Question | Resolution | Where |
|---|---|---|---|
| 1 | v1 feature ceiling | Multi-scenario **+** CSV/JSON export both ship in v1 | proposal §Scope; §3 `lib/export/` |
| 2 | Conflict resolution | LWW on Supabase server `now()` via DB trigger; whole-scenario replace | D7, §4.3, §7 |
| 3 | Locale strategy | `[locale]` segment, `es` only, middleware-ready; no i18n runtime in v1 | D5 |
| 4 | Claude API access | Server-side proxy at `app/api/funds/lookup/route.ts`; key never client-side | D4/§4.2, `fund-lookup` spec |

All four are **CLOSED** and out of scope for re-litigation. No blocking questions remain for pass 1.

**Threat matrix**: `N/A` — the reference matrix covers shell, subprocess, git/PR automation, and
executable-file classification boundaries. This change introduces none of them. The one external
boundary (`/api/funds/lookup`) is an outbound HTTPS call to a fixed host with a length-capped,
non-templated body; its adversarial cases (missing key, truncation, malformed JSON, non-2xx,
oversized input) are enumerated in the `fund-lookup` spec and carry into pass-2 RED tests.

**Deferred to pass 2**: golden-value computation, full test strategy, PR/work-unit breakdown. **Resolved in §9–§11 of pass 2.**

---

## 9. Golden Values (Engine Seed: JSX Default, 20y, 2.8% avg inflation)

> **Honest divergence note**: goldens are computed from `decimal.js` at 20-digit
> precision per D2. The `config.yaml` rule "validated against the JSX reference"
> is satisfied at the user-facing precision: for this seed, `decimal.js` and JSX
> float64 **agree to 0.00 EUR at 2-dp rounding** and to 6-dp on every field
> checked. Sub-cent drift at 60y horizon is ~1e-7 EUR — invisible at
> display precision. `decimal.js` is still the right choice for cross-platform
> determinism, exact `toDecimalPlaces(2)`, and resistance to pathological user
> rates. Values below are locked into `tests/golden/seed.spec.ts`. Computation:
> `/tmp/opencode/golden-compute.mjs` (ESM, decimal.js 20d, reproducible).

### 9.1 Algorithm

For each index, 12 monthly steps per year compound `balance` by
`(1+annual/100)^(1/12)-1` then add the active phase's `monthly`. `contributed`
grows by the same monthly contributions. `cumInflation` accumulates annually;
`real = nominal / cumInflation`, `gainReal = real − contributed/cumInflation`.
Mirrors `calculadora-inversion.jsx` lines 252–281 exactly in shape; same seed,
`Number → Decimal` swap on every intermediate.

### 9.2 Locked values — decimal.js @ precision 20

| Field | Value (EUR) |
|---|---|
| `result.totals.nominal` | `234206.60` |
| `result.totals.real` | `134814.57` |
| `result.totals.contributed` | `103000.00` |
| `result.totals.gainReal` | `75525.46` |
| `result.perIndexFinal[0].nominal` (Vanguard Global, 5000/8%) | `137104.60` |
| `result.perIndexFinal[0].contributed` | `53000.00` |
| `result.perIndexFinal[1].nominal` (Vanguard EM, 2000/6%) | `97102.00` |
| `result.perIndexFinal[1].contributed` | `50000.00` |
| `result.yearly[19]` (year 20 row) | identical to `totals` |

### 9.3 JSX float64 same-seed (reference ONLY — NOT locked)

| Field | Decimal | Float64 | Divergence |
|---|---|---|---|
| `totals.nominal` | 234206.60 | 234206.60 | 0.00 |
| `totals.real` | 134814.57 | 134814.57 | 0.00 |
| `totals.contributed` | 103000.00 | 103000.00 | 0.00 |
| `totals.gainReal` | 75525.46 | 75525.46 | 0.00 |

60y stress (720 compoundings, same seed structure extended): nominal div
~5e-8 EUR; real div ~1e-8 EUR. Both round to 0.00 at 2-dp.

### 9.4 Locked test — `tests/golden/seed.spec.ts`

```ts
import { describe, it, expect } from 'vitest';
import { runEngine } from '@/lib/simulation/engine';

const defaultSeed = {
  years: 20,
  indices: [
    { id: 'i1', name: 'Vanguard Global Stock Index Fund EUR Acc',
      initial: 5000, annualRate: 8,
      phases: [{ id: 'p1', from: 1, to: 20, monthly: 200 }] },
    { id: 'i2', name: 'Vanguard Emerging Markets Stock Index Fund EUR Acc',
      initial: 2000, annualRate: 6,
      phases: [{ id: 'p2', from: 1, to: 20, monthly: 200 }] },
  ],
  inflation: Array.from({ length: 20 }, (_, i) => ({ year: i + 1, rate: 2.8 })),
};

describe('engine: JSX default seed golden values', () => {
  it('totals match the canonical decimal.js snapshot', () => {
    const r = runEngine(defaultSeed).result;
    expect(r.totals.nominal).toBeCloseTo(234206.60, 2);
    expect(r.totals.real).toBeCloseTo(134814.57, 2);
    expect(r.totals.contributed).toBeCloseTo(103000.00, 2);
    expect(r.totals.gainReal).toBeCloseTo(75525.46, 2);
  });
  it('perIndexFinal preserves input order and matches snapshot', () => {
    const r = runEngine(defaultSeed).result;
    expect(r.perIndexFinal[0].nominal).toBeCloseTo(137104.60, 2);
    expect(r.perIndexFinal[0].contributed).toBeCloseTo(53000.00, 2);
    expect(r.perIndexFinal[1].nominal).toBeCloseTo(97102.00, 2);
    expect(r.perIndexFinal[1].contributed).toBeCloseTo(50000.00, 2);
  });
  it('yearly[19] equals totals and gainReal stays positive', () => {
    const r = runEngine(defaultSeed).result;
    expect(r.yearly[19].year).toBe(20);
    expect(r.yearly[19]).toEqual(r.totals);
    for (const row of r.yearly) {
      expect(row.real).toBeLessThanOrEqual(row.nominal + 0.005);
      expect(row.gainReal).toBeGreaterThan(0);
    }
  });
});
```

---

## 10. Test Strategy

| Layer | Tool | Scope | Coverage |
|---|---|---|---|
| Unit | `vitest` (node, no jsdom) | `lib/simulation/{engine,validate,format}`, `lib/funds/extract-json`, `lib/export/{csv,json}` | **100% line+branch on engine** (D10) |
| Store | `vitest` + minimal jsdom | `stores/{scenario,ui,sync}-store` — actions, debounce, LWW merge | every action + branches |
| Component | `@testing-library/react` + jsdom + `user-event` | ledger panels, chart container, fund-lookup 4-error UX, sync panel | render + interaction |
| Integration | `msw` + Supabase mock + Dexie real | scenario CRUD, sync push/pull round-trip, fund lookup miss→net→cache | one full flow each |
| Route handler | `msw` + zod | `app/api/funds/lookup` POST — 503/200/400/502/413/truncated (all 6 spec scenarios) | every status path |
| Visual / E2E | — | **out of scope v1** (proposal) | — |

**Coverage gates**: engine 100% line+branch; project-wide ≥80% (`config.yaml`
`verify.coverage_threshold`). `pnpm vitest run --coverage` wired in Phase 0.

**Mock strategy**: `vi.mock('@/lib/db/dexie')` and `vi.mock('@/lib/supabase/client')`
for store/sync unit tests; `msw` for the route handler and Supabase PostgREST;
`fake-indexeddb` only when a store seam isn't enough. **No network or live
Supabase** in CI.

**RED-first sequencing**: `config.yaml` `strict_tdd: true` — every PR in §11
opens with a failing test. `sdd-apply` MUST refuse production code if its
matching test file is empty (or contains only `it.todo`).

**Engine test domains** (PR 1's spec-compliance list):
- Happy path == goldens (§9).
- Empty indices → zero totals, no throw.
- Single index, single phase, 1y horizon.
- Phase boundaries (`y === from`, `y === to`, `y === from-1`, `y === to+1`).
- Overlapping phases → `EngineInputError { reason: 'overlapping_phases' }`.
- `inflation.length !== years` → `'inflation_year_mismatch'`.
- `years < 1 || years > 60` → `'years_out_of_range'`.
- `NaN` in `rate|initial|monthly` → `'nan_input'`.
- `from > to` and negative `monthly` → proceed + `console.warn`.
- 60-year horizon regression (no goldens locked; just non-NaN, monotonicity).


---

## 11. PR Strategy (10 work units, each ≤ 400 lines)

> **Phase 0 prerequisite** runs as a separate commit on the base branch (not a
> PR-able work unit by itself): `pnpm dlx create-next-app@15` + Serwist +
> `vitest@3` + `@testing-library/react` + `decimal.js` + `idb-keyval` check +
> `pnpm build` emits `public/sw.js`. Then every PR below is gated on
> `pnpm vitest run && pnpm build && tsc --noEmit && pnpm lint` passing.

| # | Scope | New files | Deps | Est. | Test plan | Flag |
|---|---|---|---|---|---|---|
| **P1** | Types + Engine + goldens | `lib/simulation/{types,engine,validate,format}.ts`, `tests/golden/seed.spec.ts`, `tests/golden/60y.spec.ts` | Phase 0 | ~280 | full engine spec (§10 domains); goldens locked | OK |
| **P2** | Dexie + Zustand stores + inflation-store fix | `lib/db/{dexie,scenarios,fund-cache}.ts`, `stores/{scenario,ui,sync}-store.ts` | P1 | ~340 | store actions, debounce, year→inflation extend regression (the NaN-cumInflation bug) | OK |
| **P3** | RSC shell + ledger panel (no chart) | `app/[locale]/{layout,page}.tsx`, `app/[locale]/offline/page.tsx`, `components/calculator-island.tsx`, `components/ledger/{Horizon,IndexCard,PhaseRow,InflationGrid,ScenarioList}.tsx` (5 of 12) | P2 | ~370 | RTL: add/remove index, add/remove phase, year change auto-extends inflation | OK |
| **P4** | Results + Chart + Breakdown (read-only from store) | `components/ledger/{HeroCards,ProjectionChart,BreakdownTable,YearlyTable}.tsx`, `components/ui/{NumberInput,TextInput}.tsx` | P2, P3 | ~330 | RTL: renders seed totals from store fixtures; chart receives `chartData` with `Math.round`-equivalent from `format.ts` | OK |
| **P5** | Inflation editor + bug fix coverage | `components/ledger/InflationGrid.tsx` (full), add `avgRateInput` field, wire `updateInflationYear`/`applyAverageToEstimates` | P3, P4 | ~200 | RTL: changing year 20→25 APPENDS 5 rows at avg; 25→20 TRUNCATES; per-year edit flips `real:true`; "aplicar media" only touches non-real rows | OK |
| **P6** | Fund lookup server proxy + Dexie cache + 4-error UX | `app/api/funds/lookup/route.ts`, `lib/funds/{extract-json,lookup-client}.ts`, `components/ui/{IconButton,Toast,LiveRegion}.tsx`, `components/ledger/FundLookupPanel.tsx` (12/12) | P2, P3 | ~360 | `msw` × 6 handlers (200, 503 missing key, 400 bad JSON, 502 non-2xx, 413 oversized name, 200 truncated); Dexie TTL freshness; in-flight dedupe; debounce | OK |
| **P7** | Cloud sync (Supabase, server timestamps, LWW) | `lib/supabase/{client,sync}.ts`, `components/ledger/SyncPanel.tsx`, `supabase/migrations/0001_init.sql` | P2 | ~290 | msw PostgREST; round-trip push→delete-local→pull→restored; LWW via `updated_at` desc; conflicting-edit toast | OK |
| **P8** | Multi-scenario CRUD UI + CSV/JSON export | `components/ledger/ScenarioList.tsx` (already in P3 — extend here), `lib/export/{csv,json}.ts`, `components/ledger/ExportMenu.tsx` | P2, P3, P4 | ~260 | RTL: create/duplicate/rename/delete/set-active round-trip; CSV uses es-ES separators; JSON round-trip preserves schemaVersion | **close to budget — split 8a (CRUD) + 8b (export) if review feels it** |
| **P9** | PWA shell (Serwist, manifest, offline, install) | `app/sw.ts`, `app/manifest.ts`, `public/icons/{192,512,512-maskable,apple-touch}.png`, `public/offline.html`, `components/ui/InstallBanner.tsx` | Phase 0 | ~250 | `pnpm build` produces `sw.js` + `manifest.webmanifest`; LH PWA ≥ 90; offline.html served when both SW + network fail; `beforeinstallprompt` surfaced (not auto-fired) | OK |
| **P10** | Accessibility pass (contrast bump `#6B7684`→`#8A959E`, ARIA, `:focus-visible` gold, semantic HTML) | edits across `components/ui/*` + `components/ledger/*`; `tokens.css` palette | P3..P9 | ~180 | `axe-core`/`jest-axe` per component; keyboard-only flow through every panel; screen-reader walk via `getByRole` | OK |

**Cumulative estimate**: ~2860 lines of production + ~1100 of tests across
all 10 PRs. PR 8 has the only reasonable split risk; flag in review. No PR
is large enough on its own to need a `size:exception`.

**Merge order** matters only between P1→P2→P3; P4/P5/P6/P7 can interleave
behind P3 as long as each one's deps are present. P8–P10 are pure aggregation
over earlier PRs.

---

## 12. Open Questions — Resolved (Pass 2)

**All 4 prior questions remain CLOSED** (carried from §8, no scope creep):
- ✅ Multi-scenario v1 (`scenario-management` + `export` both ship).
- ✅ Server timestamps (`updated_at := now()` BEFORE INSERT OR UPDATE trigger; D7).
- ✅ Locale `[locale]=es` middleware-ready (D5).
- ✅ Claude server proxy at `app/api/funds/lookup/route.ts` (D4, §4.2).

**New open questions surfaced during pass 2:**
- **None blocking.** The only finding worth recording for `sdd-apply`: the
  decimal.js vs float64 divergence for the canonical 20y seed is `0.00` EUR at
  the user-facing precision (see §9.3). The audit rule in `config.yaml` is
  satisfied; engineers do NOT need to widen tolerance to absorb invented drift.
  If a future seed or horizon (`years > 40` with sub-cent precision uses) reveals
  non-zero divergence at 2-dp, *that* is when goldens get re-locked — until then
  the canonical 2-dp values in §9.2 stand.
