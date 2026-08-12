import { db } from './dexie';

const DEFAULT_TTL_DAYS = 30;

export function isFresh(fetchedAt: string, ttlDays: number = DEFAULT_TTL_DAYS): boolean {
  const age = Date.now() - new Date(fetchedAt).getTime();
  return age < ttlDays * 86_400_000;
}

export async function getFundCache(
  key: string,
  ttlDays: number = DEFAULT_TTL_DAYS,
): Promise<Record<string, unknown> | null> {
  const entry = await db.fundCache.get(key);
  if (!entry) return null;
  if (!isFresh(entry.fetchedAt, ttlDays)) {
    await db.fundCache.delete(key);
    return null;
  }
  return entry.result;
}

export async function putFundCache(
  key: string,
  result: Record<string, unknown>,
): Promise<void> {
  await db.fundCache.put({
    key,
    result,
    fetchedAt: new Date().toISOString(),
  });
}
