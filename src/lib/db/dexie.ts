import Dexie, { type Table } from 'dexie';

export type ScenarioRecord = {
  id: string;
  name: string;
  isActive: boolean;
  payload: Record<string, unknown>; // full Scenario payload
  createdAt: string;
  updatedAt: string;
};

export type FundCacheRecord = {
  query: string; // normalized
  result: Record<string, unknown>;
  cachedAt: string;
};

export type SettingsRecord = {
  key: string;
  value: unknown;
};

export class InversionesDB extends Dexie {
  scenarios!: Table<ScenarioRecord, string>;
  fundCache!: Table<FundCacheRecord, string>;
  settings!: Table<SettingsRecord, string>;

  constructor() {
    super('calculadora-inversiones');
    this.version(1).stores({
      scenarios: 'id, updatedAt, isActive',
      fundCache: 'query, cachedAt',
      settings: 'key',
    });
  }
}

export const db = typeof window !== 'undefined' ? new InversionesDB() : (null as unknown as InversionesDB);
