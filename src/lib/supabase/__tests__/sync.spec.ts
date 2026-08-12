import { describe, it, expect, beforeEach, vi } from 'vitest';
import 'fake-indexeddb/auto';
import { db } from '@/lib/db/dexie';
import type { SupabaseClient } from '@supabase/supabase-js';

// ---------------------------------------------------------------------------
// Task 7.2 — Anonymous auth bootstrap
// ---------------------------------------------------------------------------

const mockUuid = 'test-user-uuid-0000-0000-000000000001';

vi.stubGlobal('crypto', {
  ...crypto,
  randomUUID: vi.fn(() => mockUuid),
});

describe('Anonymous auth bootstrap (Task 7.2)', () => {
  beforeEach(async () => {
    await db.settings.clear();
    vi.clearAllMocks();
  });

  it('generates a UUID and persists it on first call', async () => {
    const { getUserId } = await import('@/lib/supabase/sync');
    const userId = await getUserId();

    expect(userId).toBe(mockUuid);
    expect(crypto.randomUUID).toHaveBeenCalledTimes(1);

    const record = await db.settings.get('userId');
    expect(record).toEqual({ key: 'userId', value: mockUuid });
  });

  it('reuses the same UUID on subsequent calls', async () => {
    const { getUserId } = await import('@/lib/supabase/sync');

    const first = await getUserId();
    expect(first).toBe(mockUuid);

    vi.mocked(crypto.randomUUID).mockClear();

    const second = await getUserId();
    expect(second).toBe(mockUuid);
    expect(crypto.randomUUID).not.toHaveBeenCalled();
  });

  it('returns a non-empty string identifier', async () => {
    const { getUserId } = await import('@/lib/supabase/sync');
    const userId = await getUserId();
    expect(userId.length).toBeGreaterThan(20);
    expect(typeof userId).toBe('string');
  });
});

// ---------------------------------------------------------------------------
// Task 7.3 — Push scenario
// ---------------------------------------------------------------------------

function makePushMockClient(
  responseData: { updated_at: string } | null,
  errorData: { message: string } | null,
): SupabaseClient {
  const single = vi.fn().mockResolvedValue({ data: responseData, error: errorData });
  const select = vi.fn().mockReturnValue({ single });
  const upsert = vi.fn().mockReturnValue({ select });
  const from = vi.fn().mockReturnValue({ upsert });
  return { from } as unknown as SupabaseClient;
}

describe('Push scenario (Task 7.3)', () => {
  it('upserts a scenario and returns updated_at', async () => {
    const { pushScenario } = await import('@/lib/supabase/sync');
    const mockUpdatedAt = '2024-06-15T10:00:00Z';
    const mockClient = makePushMockClient({ updated_at: mockUpdatedAt }, null);

    const result = await pushScenario(mockClient, 'user-123', {
      id: 'scenario-abc',
      name: 'Test Scenario',
      years: 20,
      data: { indices: [], inflation: [], avgRateInput: 2.8 },
    });

    expect(result).toBe(mockUpdatedAt);
    expect(mockClient.from).toHaveBeenCalledWith('scenarios');
  });

  it('throws when Supabase returns an error', async () => {
    const { pushScenario } = await import('@/lib/supabase/sync');
    const mockClient = makePushMockClient(null, { message: 'RLS violation' });

    await expect(
      pushScenario(mockClient, 'user-123', {
        id: 'scenario-abc',
        name: 'Test',
        years: 10,
        data: {},
      }),
    ).rejects.toMatchObject({ message: 'RLS violation' });
  });
});

// ---------------------------------------------------------------------------
// Task 7.4 — Pull scenarios
// ---------------------------------------------------------------------------

function makePullMockClient(
  responseData: Array<Record<string, unknown>> | null,
  errorData: { message: string } | null,
): SupabaseClient {
  const order = vi.fn().mockResolvedValue({ data: responseData, error: errorData });
  const eq = vi.fn().mockReturnValue({ order });
  const select = vi.fn().mockReturnValue({ eq });
  const from = vi.fn().mockReturnValue({ select });
  return { from } as unknown as SupabaseClient;
}

describe('Pull scenarios (Task 7.4)', () => {
  it('fetches scenarios for the current user sorted by updated_at desc', async () => {
    const { pullScenarios } = await import('@/lib/supabase/sync');

    const mockRows = [
      { id: 's1', user_id: 'user-123', name: 'Recent', years: 20, data: {}, updated_at: '2024-06-15T10:00:00Z' },
      { id: 's2', user_id: 'user-123', name: 'Older', years: 10, data: {}, updated_at: '2024-01-01T00:00:00Z' },
    ];

    const mockClient = makePullMockClient(mockRows, null);

    const result = await pullScenarios(mockClient, 'user-123');

    expect(result).toHaveLength(2);
    expect(result[0].name).toBe('Recent');
    expect(result[1].name).toBe('Older');
  });

  it('returns empty array when no scenarios exist', async () => {
    const { pullScenarios } = await import('@/lib/supabase/sync');
    const mockClient = makePullMockClient([], null);

    const result = await pullScenarios(mockClient, 'user-123');
    expect(result).toEqual([]);
  });

  it('throws when Supabase returns an error', async () => {
    const { pullScenarios } = await import('@/lib/supabase/sync');
    const mockClient = makePullMockClient(null, { message: 'Network error' });

    await expect(pullScenarios(mockClient, 'user-123')).rejects.toMatchObject({
      message: 'Network error',
    });
  });
});

// ---------------------------------------------------------------------------
// Task 7.5 — LWW resolver
// ---------------------------------------------------------------------------

describe('LWW resolver (Task 7.5)', () => {
  it('keeps local when local is newer', async () => {
    const { resolveLWW } = await import('@/lib/supabase/sync');
    const local = {
      id: 's1',
      name: 'Local',
      years: 20,
      data: {},
      updatedAt: '2024-06-15T10:00:00Z',
    };
    const remote = {
      id: 's1',
      name: 'Remote',
      years: 20,
      data: {},
      updated_at: '2024-06-14T10:00:00Z',
    };

    const result = resolveLWW(local, remote);
    expect(result.kept).toBe('local');
    expect(result.scenario).toBe(local);
  });

  it('keeps remote when remote is newer', async () => {
    const { resolveLWW } = await import('@/lib/supabase/sync');
    const local = {
      id: 's1',
      name: 'Local',
      years: 20,
      data: {},
      updatedAt: '2024-06-14T10:00:00Z',
    };
    const remote = {
      id: 's1',
      name: 'Remote',
      years: 20,
      data: {},
      updated_at: '2024-06-15T10:00:00Z',
    };

    const result = resolveLWW(local, remote);
    expect(result.kept).toBe('remote');
    expect(result.scenario).toBe(remote);
  });

  it('keeps local on tie (deterministic)', async () => {
    const { resolveLWW } = await import('@/lib/supabase/sync');
    const local = {
      id: 's1',
      name: 'Local',
      years: 20,
      data: {},
      updatedAt: '2024-06-15T10:00:00Z',
    };
    const remote = {
      id: 's1',
      name: 'Remote',
      years: 20,
      data: {},
      updated_at: '2024-06-15T10:00:00Z',
    };

    const result = resolveLWW(local, remote);
    expect(result.kept).toBe('local');
    expect(result.scenario).toBe(local);
  });

  it('resolveAllLWW identifies conflicts (remote-won overwrites)', async () => {
    const { resolveAllLWW } = await import('@/lib/supabase/sync');
    const locals = [
      { id: 's1', name: 'Local v1', years: 20, data: {}, updatedAt: '2024-06-14T10:00:00Z' },
      { id: 's2', name: 'Local v2', years: 10, data: {}, updatedAt: '2024-06-15T10:00:00Z' },
    ];
    const remotes = [
      { id: 's1', name: 'Remote v1', years: 20, data: {}, updated_at: '2024-06-15T10:00:00Z' },
      { id: 's2', name: 'Remote v2', years: 10, data: {}, updated_at: '2024-06-14T10:00:00Z' },
    ];

    const { winners, conflicts } = resolveAllLWW(locals, remotes);

    expect(conflicts).toHaveLength(1);
    expect(conflicts[0].id).toBe('s1');

    expect(winners).toHaveLength(2);
    const s1Winner = winners.find((w) => w.id === 's1');
    const s2Winner = winners.find((w) => w.id === 's2');
    expect(s1Winner).toMatchObject({ name: 'Remote v1' });
    expect(s2Winner).toMatchObject({ name: 'Local v2' });
  });

  it('resolveAllLWW accepts new remote scenarios with no local counterpart', async () => {
    const { resolveAllLWW } = await import('@/lib/supabase/sync');
    const locals: Array<{ id: string; name: string; years: number; data: Record<string, unknown>; updatedAt: string }> = [];
    const remotes = [
      { id: 's1', name: 'New Remote', years: 20, data: {}, updated_at: '2024-06-15T10:00:00Z' },
    ];

    const { winners, conflicts } = resolveAllLWW(locals, remotes);

    expect(winners).toHaveLength(1);
    expect(winners[0]).toMatchObject({ name: 'New Remote' });
    expect(conflicts).toHaveLength(0);
  });

  it('resolveAllLWW includes local-only scenarios not in remote', async () => {
    const { resolveAllLWW } = await import('@/lib/supabase/sync');
    const locals = [
      { id: 's1', name: 'Local Only', years: 20, data: {}, updatedAt: '2024-06-15T10:00:00Z' },
    ];
    const remotes: Array<{ id: string; name: string; years: number; data: Record<string, unknown>; updated_at: string }> = [];

    const { winners, conflicts } = resolveAllLWW(locals, remotes);

    expect(winners).toHaveLength(1);
    expect(winners[0]).toMatchObject({ name: 'Local Only' });
    expect(conflicts).toHaveLength(0);
  });
});
