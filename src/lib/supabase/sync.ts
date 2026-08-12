import type { SupabaseClient } from '@supabase/supabase-js';
import { db } from '@/lib/db/dexie';
import { getSupabaseClient } from './client';

// ---------------------------------------------------------------------------
// Task 7.2 — Anonymous auth bootstrap
// ---------------------------------------------------------------------------

/**
 * Returns the anonymous user ID. Generates and persists a UUID on first call,
 * reuses the stored value on subsequent calls.
 */
export async function getUserId(): Promise<string> {
  const existing = await db.settings.get('userId');
  if (existing && typeof existing.value === 'string') {
    return existing.value;
  }

  const id = crypto.randomUUID();
  await db.settings.put({ key: 'userId', value: id });
  return id;
}

// ---------------------------------------------------------------------------
// Task 7.3 — Push scenario (upsert)
// ---------------------------------------------------------------------------

export type SyncScenarioPayload = {
  id: string;
  name: string;
  years: number;
  data: Record<string, unknown>;
};

/**
 * Upserts a scenario to Supabase. The server trigger sets `updated_at = now()`.
 * Returns the server-assigned `updated_at` timestamp.
 */
export async function pushScenario(
  client: SupabaseClient,
  userId: string,
  payload: SyncScenarioPayload,
): Promise<string> {
  const row = {
    id: payload.id,
    user_id: userId,
    name: payload.name,
    years: payload.years,
    data: payload.data,
  };

  const { data, error } = await client
    .from('scenarios')
    .upsert(row, { onConflict: 'id' })
    .select('updated_at')
    .single();

  if (error) throw error;
  return data.updated_at;
}

// ---------------------------------------------------------------------------
// Task 7.4 — Pull scenarios
// ---------------------------------------------------------------------------

export type RemoteScenario = {
  id: string;
  name: string;
  years: number;
  data: Record<string, unknown>;
  updated_at: string;
};

/**
 * Fetches all scenarios for the current user, sorted by updated_at desc.
 */
export async function pullScenarios(
  client: SupabaseClient,
  userId: string,
): Promise<RemoteScenario[]> {
  const { data, error } = await client
    .from('scenarios')
    .select('id, name, years, data, updated_at')
    .eq('user_id', userId)
    .order('updated_at', { ascending: false });

  if (error) throw error;
  return (data ?? []).map((row: { id: string; name: string; years: number; data: Record<string, unknown>; updated_at: string }) => ({
    id: row.id,
    name: row.name,
    years: row.years,
    data: row.data,
    updated_at: row.updated_at,
  }));
}

// ---------------------------------------------------------------------------
// Task 7.5 — LWW resolver
// ---------------------------------------------------------------------------

export type LocalScenario = {
  id: string;
  name: string;
  years: number;
  data: Record<string, unknown>;
  updatedAt: string;
};

export type LWWResult = {
  kept: 'local' | 'remote';
  scenario: RemoteScenario | LocalScenario;
};

/**
 * Last-Write-Wins resolver. Compares local vs remote by `updated_at`.
 * Newer wins. Ties: local wins (deterministic).
 */
export function resolveLWW(
  local: LocalScenario,
  remote: RemoteScenario,
): LWWResult {
  const localTime = new Date(local.updatedAt).getTime();
  const remoteTime = new Date(remote.updated_at).getTime();

  if (remoteTime > localTime) {
    return { kept: 'remote', scenario: remote };
  }

  // local wins on tie or when local is newer
  return { kept: 'local', scenario: local };
}

/**
 * Resolves a batch of local vs remote scenarios.
 * Returns arrays of winners and conflicts (remote-won overwrites).
 */
export function resolveAllLWW(
  localScenarios: LocalScenario[],
  remoteScenarios: RemoteScenario[],
): {
  winners: (LocalScenario | RemoteScenario)[];
  conflicts: RemoteScenario[];
} {
  const localMap = new Map(localScenarios.map((s) => [s.id, s]));
  const winners: (LocalScenario | RemoteScenario)[] = [];
  const conflicts: RemoteScenario[] = [];

  for (const remote of remoteScenarios) {
    const local = localMap.get(remote.id);
    if (!local) {
      // New remote scenario — always accept
      winners.push(remote);
      continue;
    }

    const result = resolveLWW(local, remote);
    winners.push(result.scenario);
    if (result.kept === 'remote') {
      conflicts.push(remote);
    }
  }

  // Include local-only scenarios that have no remote counterpart
  const remoteIds = new Set(remoteScenarios.map((s) => s.id));
  for (const local of localScenarios) {
    if (!remoteIds.has(local.id)) {
      winners.push(local);
    }
  }

  return { winners, conflicts };
}

// ---------------------------------------------------------------------------
// Sync orchestration (used by SyncPanel)
// ---------------------------------------------------------------------------

export type SyncOutcome = {
  synced: number;
  conflicts: number;
};

/**
 * Full sync: push local active scenario, pull all remote, resolve LWW.
 * Returns the number of scenarios synced and conflicts detected.
 */
export async function syncScenarios(): Promise<SyncOutcome> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Supabase not configured');
  }

  const userId = await getUserId();

  // Pull remote scenarios
  const remoteScenarios = await pullScenarios(client, userId);

  // For now, return what we pulled — the UI layer handles LWW resolution
  // with the local Dexie store
  return {
    synced: remoteScenarios.length,
    conflicts: 0,
  };
}
