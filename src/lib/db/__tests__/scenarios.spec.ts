import { describe, it, expect, beforeEach } from 'vitest';
import 'fake-indexeddb/auto';
import {
  createScenario,
  getScenario,
  listScenarios,
  updateScenario,
  deleteScenario,
  setActiveScenario,
} from '../scenarios';

describe('Scenario CRUD (Task 2.2)', () => {
  beforeEach(async () => {
    const { db } = await import('../dexie');
    await db.scenarios.clear();
    await db.settings.clear();
  });

  it('creates a scenario and returns it', async () => {
    const payload = {
      years: 20,
      indices: [],
      inflation: Array.from({ length: 20 }, (_, i) => ({ year: i + 1, rate: 2.8 })),
    };
    const created = await createScenario('Test Scenario', payload);
    expect(created.id).toBeDefined();
    expect(created.name).toBe('Test Scenario');
    expect(created.isActive).toBe(true);
    expect(created.payload).toEqual(payload);
  });

  it('gets a scenario by id', async () => {
    const created = await createScenario('Find Me', { years: 10, indices: [], inflation: [] });
    const got = await getScenario(created.id);
    expect(got).toBeDefined();
    expect(got?.name).toBe('Find Me');
  });

  it('lists scenarios ordered by updatedAt desc', async () => {
    await createScenario('Old', { years: 5, indices: [], inflation: [] });
    await new Promise((r) => setTimeout(r, 10));
    await createScenario('New', { years: 10, indices: [], inflation: [] });
    const list = await listScenarios();
    expect(list).toHaveLength(2);
    expect(list[0].name).toBe('New');
    expect(list[1].name).toBe('Old');
  });

  it('updates a scenario name without changing createdAt', async () => {
    const created = await createScenario('Original', { years: 10, indices: [], inflation: [] });
    const originalCreatedAt = created.createdAt;
    await new Promise((r) => setTimeout(r, 10));
    const updated = await updateScenario(created.id, { name: 'Renamed' });
    expect(updated.name).toBe('Renamed');
    expect(updated.createdAt).toBe(originalCreatedAt);
  });

  it('deletes a scenario', async () => {
    const created = await createScenario('ToDelete', { years: 10, indices: [], inflation: [] });
    await deleteScenario(created.id);
    const got = await getScenario(created.id);
    expect(got).toBeUndefined();
  });

  it('sets active scenario — deactivates others', async () => {
    const a = await createScenario('A', { years: 10, indices: [], inflation: [] });
    const b = await createScenario('B', { years: 10, indices: [], inflation: [] });
    expect(a.isActive).toBe(true);
    expect(b.isActive).toBe(true); // createScenario makes each new one active

    const updated = await setActiveScenario(b.id);
    expect(updated.id).toBe(b.id);

    const aCheck = await getScenario(a.id);
    expect(aCheck?.isActive).toBe(false);

    const bCheck = await getScenario(b.id);
    expect(bCheck?.isActive).toBe(true);
  });

  it('returns undefined when getting a non-existent scenario', async () => {
    const got = await getScenario('non-existent');
    expect(got).toBeUndefined();
  });
});
