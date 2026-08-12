import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import 'fake-indexeddb/auto';
import { lookupFundClient, resetInFlight, clearFundCache } from '../lookup-client';
import { putFundCache } from '@/lib/db/fund-cache';

describe('lookupFundClient (Task 6.3 + 6.4)', () => {
  beforeEach(async () => {
    vi.resetModules();
    resetInFlight();
    await clearFundCache();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('RED: returns cached result when Dexie has a fresh entry', async () => {
    const cachedResult = {
      ok: true,
      data: {
        encontrado: true,
        nombre_oficial: 'Vanguard Global Cached',
        anio_inicio_datos: '2010-01-01',
        rentabilidad_media_anual: 8.0,
        fuente: 'Cached Source',
        nota: '',
      },
    };

    await putFundCache('vanguard global', cachedResult);

    const result = await lookupFundClient('Vanguard Global');
    expect(result).toEqual(cachedResult);
  });

  it('RED: calls API on cache miss and caches the result', async () => {
    const apiResult = {
      ok: true,
      data: {
        encontrado: true,
        nombre_oficial: 'Vanguard Global API',
        anio_inicio_datos: '2010-01-01',
        rentabilidad_media_anual: 8.5,
        fuente: 'Morningstar',
        nota: '',
      },
    };

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify(apiResult), { status: 200 }),
    );

    const result = await lookupFundClient('Vanguard Global');
    expect(result).toEqual(apiResult);
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/funds/lookup',
      expect.objectContaining({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Vanguard Global' }),
      }),
    );

    // Verify it's now cached
    const { getFundCache } = await import('@/lib/db/fund-cache');
    const cached = await getFundCache('vanguard global');
    expect(cached).toEqual(apiResult);
  });

  it('RED: dedupes in-flight requests for the same query', async () => {
    let resolveFetch: (value: Response) => void;
    const fetchPromise = new Promise<Response>((resolve) => {
      resolveFetch = resolve;
    });

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockReturnValue(fetchPromise);

    // Start two concurrent requests
    const promise1 = lookupFundClient('Vanguard Global');
    const promise2 = lookupFundClient('Vanguard Global');

    // Resolve the fetch
    const apiResult = { ok: true, data: { encontrado: true, nombre_oficial: 'Test', anio_inicio_datos: null, rentabilidad_media_anual: null, fuente: '', nota: '' } };
    resolveFetch!(new Response(JSON.stringify(apiResult), { status: 200 }));

    const [result1, result2] = await Promise.all([promise1, promise2]);
    expect(result1).toEqual(apiResult);
    expect(result2).toEqual(apiResult);

    // fetch should have been called only ONCE
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('RED: normalizes cache key (lowercase + trim)', async () => {
    const cachedResult = {
      ok: true,
      data: {
        encontrado: true,
        nombre_oficial: 'Vanguard',
        anio_inicio_datos: null,
        rentabilidad_media_anual: null,
        fuente: '',
        nota: '',
      },
    };

    // Cache with lowercase
    await putFundCache('vanguard global', cachedResult);

    // Lookup with different casing/whitespace
    const result = await lookupFundClient('  VANGUARD GLOBAL  ');
    expect(result).toEqual(cachedResult);
  });

  it('RED: returns error response from API on failure', async () => {
    const errorResult = { ok: false, code: 'api_error' as const, message: 'Test error' };

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify(errorResult), { status: 200 }),
    );

    const result = await lookupFundClient('Nonexistent Fund');
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe('api_error');
    }
  });

  it('RED: does not cache error responses', async () => {
    const errorResult = { ok: false, code: 'truncated' as const, message: 'Truncated' };

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify(errorResult), { status: 200 }),
    );

    await lookupFundClient('Test Fund');

    // Should NOT be in cache
    const { getFundCache } = await import('@/lib/db/fund-cache');
    const cached = await getFundCache('test fund');
    expect(cached).toBeNull();
  });
});
