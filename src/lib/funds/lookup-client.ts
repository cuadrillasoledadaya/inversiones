import { getFundCache, putFundCache } from '@/lib/db/fund-cache';
import type { FundLookupResult } from './types';

/** In-flight deduplication map: normalized query → pending promise. */
const inFlight = new Map<string, Promise<FundLookupResult>>();

/** Normalize a query string for cache key: lowercase + trim. */
function normalizeKey(name: string): string {
  return name.trim().toLowerCase();
}

/**
 * Look up a fund by name, cache-first.
 *
 * 1. Check Dexie fundCache (30d TTL).
 * 2. If miss, POST to /api/funds/lookup.
 * 3. Cache successful results.
 * 4. Dedupe in-flight requests for the same query.
 */
export async function lookupFundClient(name: string): Promise<FundLookupResult> {
  const key = normalizeKey(name);

  // 1. Check Dexie cache
  const cached = await getFundCache(key);
  if (cached !== null) {
    return cached as unknown as FundLookupResult;
  }

  // 2. In-flight deduplication
  const existing = inFlight.get(key);
  if (existing) {
    return existing;
  }

  // 3. Make the API call
  const promise = (async (): Promise<FundLookupResult> => {
    try {
      const response = await fetch('/api/funds/lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim() }),
      });

      // Handle 503 (API key not configured)
      if (response.status === 503) {
        const body = await response.json();
        return {
          ok: false,
          code: 'api_error',
          message: body.message ?? 'ANTHROPIC_API_KEY no configurada',
        };
      }

      const result = (await response.json()) as unknown as FundLookupResult;

      // 4. Cache only successful results
      if (result.ok) {
        await putFundCache(key, result as unknown as Record<string, unknown>);
      }

      return result;
    } finally {
      // Always clean up in-flight map
      inFlight.delete(key);
    }
  })();

  inFlight.set(key, promise);
  return promise;
}

/** Reset in-flight map (for testing). */
export function resetInFlight(): void {
  inFlight.clear();
}

/** Clear the Dexie fund cache (for testing). */
export async function clearFundCache(): Promise<void> {
  const { db } = await import('@/lib/db/dexie');
  await db.fundCache.clear();
}
