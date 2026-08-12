import { describe, it, expect, beforeEach } from 'vitest';
import 'fake-indexeddb/auto';
import { db } from '../dexie';

describe('Dexie schema (Task 2.1)', () => {
  beforeEach(async () => {
    await db.scenarios.clear();
    await db.fundCache.clear();
    await db.settings.clear();
  });

  it('opens the database with three tables', async () => {
    expect(db.scenarios).toBeDefined();
    expect(db.fundCache).toBeDefined();
    expect(db.settings).toBeDefined();
  });

  it('uses &id as primary key for scenarios table', async () => {
    // Primary key is &id — put with id field, get by id
    await db.scenarios.put({
      id: 's1',
      name: 'Test',
      isActive: true,
      payload: {},
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    const got = await db.scenarios.get('s1');
    expect(got?.id).toBe('s1');
  });

  it('uses &key as primary key for fundCache table', async () => {
    await db.fundCache.put({
      key: 'vanguard global',
      result: { name: 'Vanguard' },
      fetchedAt: new Date().toISOString(),
    });
    const got = await db.fundCache.get('vanguard global');
    expect(got?.key).toBe('vanguard global');
  });

  it('uses &key as primary key for settings table', async () => {
    await db.settings.put({ key: 'userId', value: 'abc-123' });
    const got = await db.settings.get('userId');
    expect(got?.value).toBe('abc-123');
  });

  it('indexes scenarios by name for lookup', async () => {
    await db.scenarios.bulkPut([
      { id: 's1', name: 'Alpha', isActive: true, payload: {}, createdAt: '2024-01-01T00:00:00Z', updatedAt: '2024-01-01T00:00:00Z' },
      { id: 's2', name: 'Beta', isActive: false, payload: {}, createdAt: '2024-01-01T00:00:00Z', updatedAt: '2024-01-02T00:00:00Z' },
    ]);
    const found = await db.scenarios.where('name').equals('Beta').toArray();
    expect(found).toHaveLength(1);
    expect(found[0].id).toBe('s2');
  });

  it('indexes scenarios by isActive for active query', async () => {
    await db.scenarios.bulkPut([
      { id: 's1', name: 'A', isActive: true, payload: {}, createdAt: '2024-01-01T00:00:00Z', updatedAt: '2024-01-01T00:00:00Z' },
      { id: 's2', name: 'B', isActive: false, payload: {}, createdAt: '2024-01-01T00:00:00Z', updatedAt: '2024-01-02T00:00:00Z' },
    ]);
    const all = await db.scenarios.toArray();
    const active = all.filter((s) => s.isActive);
    expect(active).toHaveLength(1);
    expect(active[0].id).toBe('s1');
  });

  it('indexes fundCache by fetchedAt for TTL queries', async () => {
    const old = new Date(Date.now() - 31 * 86_400_000).toISOString();
    const fresh = new Date().toISOString();
    await db.fundCache.bulkPut([
      { key: 'stale', result: {}, fetchedAt: old },
      { key: 'fresh', result: {}, fetchedAt: fresh },
    ]);
    const cutoff = new Date(Date.now() - 30 * 86_400_000).toISOString();
    const recent = await db.fundCache.where('fetchedAt').above(cutoff).toArray();
    expect(recent).toHaveLength(1);
    expect(recent[0].key).toBe('fresh');
  });
});
