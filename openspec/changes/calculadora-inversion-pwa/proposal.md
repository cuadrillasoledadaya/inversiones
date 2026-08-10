# Proposal: Calculadora de Inversión PWA

## Intent

Migrate `calculadora-inversion.jsx` (791-line single-file React, no persistence, client-side API key exposure, silent inflation bug) into a production Next.js 15 PWA: multi-scenario, cloud sync, offline-first, WCAG AA.

## Scope

### In Scope
- Multi-scenario CRUD with Dexie + optional Supabase sync
- Decimal.js engine (20-digit precision, 100% coverage)
- Server-side Claude API proxy (no client key)
- CSV + JSON export
- PWA shell (Serwist, manifest, offline, install prompt)
- WCAG AA fixes, ARIA labels, focus rings
- `[locale]` routing (ES v1, middleware-ready)
- Server-trusted `updatedAt`, LWW resolution

### Out of Scope
- Multi-currency, FX, World Bank CPI, Twelve Data
- i18n EN, lump-sum, decumulation, tax/fees
- E2E, visual regression, push notifications
- Auto-sync (manual button v1), Supabase Auth (v2)
- Per-field diff / vector clocks (whole-scenario replace v1)

## Capabilities

> No base specs exist (`openspec/specs/` empty). All capabilities are NEW.

### New Capabilities
- `calculation-engine`: Pure function — monthly compounding, phase resolution, real-value via decimal.js (20 digits). 100% coverage.
- `scenario-data-model`: Strict TS types (Scenario, Index, Phase, InflationRow, FundCache) — canonical types all capabilities import.
- `scenario-management`: Multi-scenario CRUD — create, list, rename, duplicate, delete, set-active. Zustand + Dexie.
- `ledger-ui`: Left panel — horizon, indices with phases, inflation grid. Faithful to JSX layout + dark palette.
- `results-visualization`: Hero cards, ComposedChart (Nominal/Aportado/Real), breakdown + year-by-year tables.
- `inflation-editor`: Per-year series, real markers, average fill — includes missing-year default fix.
- `fund-lookup`: Server proxy (`/api/funds/lookup`), Dexie cache (30d TTL), 4-error UX, retry strategy.
- `local-persistence`: Dexie schema, Zustand stores (scenario/ui/sync), serialization boundary (excludes transient state).
- `cloud-sync`: Supabase env-gated sync, server `now()` timestamps, LWW, anonymous userId, sync status UI.
- `export`: CSV detail table download + JSON export/import (full scenario with analysis metadata).
- `pwa-shell`: Serwist sw.ts, manifest.ts, PWA icons, offline.html, `beforeinstallprompt` UX + iOS Safari detection.
- `accessibility`: Contrast bump (`#6B7684` → `#8A959E`), aria-label on icon buttons, `:focus-visible` gold outline, semantic HTML.

### Modified Capabilities
- None (no base specs).

## Approach

Phase 0 scaffold → Engine (golden values from decimal.js, not JSX floats) → Types + Dexie + Stores (fix inflation bug) → UI migration (server shell + client island) → Fund proxy → Cloud sync → PWA + export → Accessibility pass.

## Affected Areas

| Area | Impact | Description |
|------|--------|-------------|
| `src/lib/simulation/engine.ts` | New | Pure calc engine, decimal.js 20 digits |
| `src/lib/simulation/types.ts` | New | Canonical TS types |
| `src/stores/*.ts` | New | Zustand stores (scenario, ui, sync) |
| `src/lib/db/dexie.ts` | New | IndexedDB schema + CRUD |
| `src/lib/supabase/*.ts` | New | Optional Supabase client + sync |
| `src/app/api/funds/lookup/route.ts` | New | Claude API server proxy |
| `src/components/ledger/*.tsx` | New | 12 component files |
| `src/components/ui/*.tsx` | New | Reusable accessible inputs |
| `src/app/sw.ts` | New | Serwist service worker |
| `src/app/[locale]/page.tsx` | New | Server shell + client island |
| `src/styles/tokens.css` | New | CSS custom properties |
| `public/icons/`, `public/offline.html` | New | PWA assets |
| `.env.example` | New | ANTHROPIC_API_KEY, Supabase vars |
| `calculadora-inversion.jsx` | Reference | Source of truth (unchanged) |

## Risks

| Risk | Likelihood | Mitigation |
|------|------------|------------|
| Serwist + Next.js 15 `sw.js` fails | Medium | Validate in Phase 0, fail fast |
| Decimal.js ↔ Recharts boundary | Low | Single `toChartNumber()` helper |
| Bundle > 250KB JS | Medium | Lazy-load decimal.js, subset fonts |
| Inflation bug regresses | Medium | Store-layer test: missing years → avgRateInput |
| Claude API cost overrun | Low | Dexie 30d TTL, client checks cache first |

## Rollback Plan

- Per-PR revert via `git revert` (each capability independent)
- Supabase sync gated by env var — absent = Dexie-only, fully functional
- Fund lookup disabled without `ANTHROPIC_API_KEY` (tooltip, no broken calls)
- PWA optional — app works as SPA if Serwist fails
- Full rollback: delete change folder, revert commits; JSX untouched

## Dependencies

- Node.js 20+, pnpm
- Supabase project (optional)
- Anthropic API key (optional)
- PWA icons (192, 512, maskable, apple-touch)

## Success Criteria

- [ ] 100% engine coverage, 80%+ global
- [ ] 158+ Vitest tests passing
- [ ] `pnpm build` produces `sw.js` + `manifest.webmanifest`
- [ ] Lighthouse PWA ≥ 90
- [ ] JS bundle ≤ 250KB gzipped
- [ ] All icon buttons have `aria-label`, contrast ≥ 4.5:1
- [ ] Fund lookup offline after first call (Dexie hit)
- [ ] Export/import round-trips without data loss
- [ ] Supabase sync: push → delete local → pull → restored
- [ ] Zero `tsc --noEmit` strict errors

## PR Strategy

10 work units (each ≤ 400 lines):
1. Scaffold (Next.js, TS, Vitest, Serwist, Supabase, tokens)
2. Types + Engine + golden values
3. Dexie + Stores + inflation fix
4. UI Shell + Ledger panels
5. Results + Chart + Breakdown
6. Inflation Editor
7. Fund Lookup + proxy + msw tests
8. Cloud Sync + LWW
9. PWA + Export (CSV/JSON)
10. Accessibility pass (contrast, ARIA, focus, semantic)

## Phase 0 Prerequisite

Before any capability: Next.js 15 + TS strict + Vitest + Serwist + Supabase scaffold MUST land and verify:
- `pnpm build` succeeds, produces `sw.js`
- `pnpm vitest run` executes
- `tsc --noEmit` passes strict
- Supabase client graceful without env vars

Validate early, fail fast — PWA + Next.js 15 is the highest-risk dependency.
