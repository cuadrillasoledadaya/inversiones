import { describe, it, expect, beforeEach } from 'vitest';
import 'fake-indexeddb/auto';
import { db } from '../dexie';

describe('Dexie schema', () => {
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

  it('writes and reads a scenario record', async () => {
    await db.scenarios.put({
      id: 's1', name: 'Test', isActive: true, payload: {},
      createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    });
    const got = await db.scenarios.get('s1');
    expect(got?.name).toBe('Test');
  });
});
