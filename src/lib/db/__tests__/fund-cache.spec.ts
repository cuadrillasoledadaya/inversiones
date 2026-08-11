import { describe, it, expect, beforeEach } from 'vitest';
import 'fake-indexeddb/auto';
import { getFundCache, putFundCache, isFresh } from '../fund-cache';

describe('Fund cache (Task 2.2)', () => {
  beforeEach(async () => {
    const { db } = await import('../dexie');
    await db.fundCache.clear();
  });

  it('puts and gets a fresh cache entry', async () => {
    const entry = { name: 'Vanguard Global', rate: 8 };
    await putFundCache('vanguard global', entry);
    const got = await getFundCache('vanguard global');
    expect(got).toEqual(entry);
  });

  it('returns null for a cache miss', async () => {
    const got = await getFundCache('nonexistent');
    expect(got).toBeNull();
  });

  it('returns null for a stale entry (30d TTL)', async () => {
    const { db } = await import('../dexie');
    const thirtyOneDaysAgo = new Date(Date.now() - 31 * 86_400_000).toISOString();
    await db.fundCache.put({
      key: 'stale-fund',
      result: { name: 'Old' },
      fetchedAt: thirtyOneDaysAgo,
    });
    const got = await getFundCache('stale-fund');
    expect(got).toBeNull();
  });

  it('returns a fresh entry that is 5 days old', async () => {
    const { db } = await import('../dexie');
    const fiveDaysAgo = new Date(Date.now() - 5 * 86_400_000).toISOString();
    await db.fundCache.put({
      key: 'fresh-fund',
      result: { name: 'Recent' },
      fetchedAt: fiveDaysAgo,
    });
    const got = await getFundCache('fresh-fund');
    expect(got).toEqual({ name: 'Recent' });
  });

  it('isFresh returns true for entries within TTL', () => {
    const fiveDaysAgo = new Date(Date.now() - 5 * 86_400_000).toISOString();
    expect(isFresh(fiveDaysAgo, 30)).toBe(true);
  });

  it('isFresh returns false for entries beyond TTL', () => {
    const thirtyOneDaysAgo = new Date(Date.now() - 31 * 86_400_000).toISOString();
    expect(isFresh(thirtyOneDaysAgo, 30)).toBe(false);
  });
});
