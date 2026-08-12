import { describe, it, expect, beforeEach } from 'vitest';
import 'fake-indexeddb/auto';
import { useSyncStore } from '../sync-store';

describe('Sync store (Task 2.4)', () => {
  beforeEach(async () => {
    const { db } = await import('@/lib/db/dexie');
    await db.settings.clear();
  });

  it('has default idle state', () => {
    const state = useSyncStore.getState();
    expect(state.status).toBe('idle');
    expect(state.lastSyncAt).toBeNull();
    expect(state.isConfigured).toBe(false);
  });

  it('transitions status to syncing then success', () => {
    useSyncStore.getState().setStatus('syncing');
    expect(useSyncStore.getState().status).toBe('syncing');
    useSyncStore.getState().setStatus('success');
    expect(useSyncStore.getState().status).toBe('success');
  });

  it('records lastSyncAt on success', () => {
    useSyncStore.getState().setLastSyncAt('2024-01-15T10:30:00Z');
    expect(useSyncStore.getState().lastSyncAt).toBe('2024-01-15T10:30:00Z');
  });

  it('sets configured flag', () => {
    useSyncStore.getState().setConfigured(true);
    expect(useSyncStore.getState().isConfigured).toBe(true);
  });
});
