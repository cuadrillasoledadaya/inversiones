import { db, type ScenarioRecord } from './dexie';

function now(): string {
  return new Date().toISOString();
}

function generateId(): string {
  return crypto.randomUUID();
}

export async function createScenario(
  name: string,
  payload: Record<string, unknown>,
): Promise<ScenarioRecord> {
  // Deactivate all existing scenarios
  const existing = await db.scenarios.toArray();
  for (const s of existing) {
    if (s.isActive) {
      await db.scenarios.update(s.id, { isActive: false });
    }
  }

  const record: ScenarioRecord = {
    id: generateId(),
    name,
    isActive: true,
    payload,
    createdAt: now(),
    updatedAt: now(),
  };
  await db.scenarios.put(record);
  return record;
}

export async function getScenario(id: string): Promise<ScenarioRecord | undefined> {
  return db.scenarios.get(id);
}

export async function listScenarios(): Promise<ScenarioRecord[]> {
  const all = await db.scenarios.toArray();
  return all.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function updateScenario(
  id: string,
  patch: Partial<Pick<ScenarioRecord, 'name' | 'payload' | 'isActive'>>,
): Promise<ScenarioRecord> {
  await db.scenarios.update(id, { ...patch, updatedAt: now() });
  const updated = await db.scenarios.get(id);
  if (!updated) throw new Error(`Scenario ${id} not found after update`);
  return updated;
}

export async function deleteScenario(id: string): Promise<void> {
  await db.scenarios.delete(id);
}

export async function setActiveScenario(id: string): Promise<ScenarioRecord> {
  const all = await db.scenarios.toArray();
  for (const s of all) {
    if (s.id !== id && s.isActive) {
      await db.scenarios.update(s.id, { isActive: false });
    }
  }
  return updateScenario(id, { isActive: true });
}
