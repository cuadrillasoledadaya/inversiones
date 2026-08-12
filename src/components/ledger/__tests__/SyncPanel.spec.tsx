import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { SupabaseClient } from '@supabase/supabase-js';

const mockClient = {} as SupabaseClient;

// Mock Supabase client — MUST be before component import
vi.mock('@/lib/supabase/client', () => ({
  getSupabaseClient: vi.fn(),
}));

vi.mock('@/lib/supabase/sync', () => ({
  getUserId: vi.fn(),
  pullScenarios: vi.fn(),
  resolveAllLWW: vi.fn(),
}));

vi.mock('@/lib/db/dexie', () => ({
  db: {
    scenarios: {
      toArray: vi.fn().mockResolvedValue([]),
    },
    settings: {
      get: vi.fn().mockResolvedValue({ key: 'userId', value: 'test-user' }),
      put: vi.fn(),
    },
  },
}));

describe('SyncPanel (Task 7.7)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
  });

  it('RED: is hidden entirely when Supabase env vars are missing', async () => {
    const { getSupabaseClient } = await import('@/lib/supabase/client');
    vi.mocked(getSupabaseClient).mockReturnValue(null);

    const { SyncPanel } = await import('@/components/ledger/SyncPanel');
    const { container } = render(<SyncPanel />);

    expect(container.firstChild).toBeNull();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('RED: renders sync button when configured', async () => {
    const { getSupabaseClient } = await import('@/lib/supabase/client');
    vi.mocked(getSupabaseClient).mockReturnValue(mockClient);

    const { SyncPanel } = await import('@/components/ledger/SyncPanel');
    render(<SyncPanel />);

    const button = screen.getByRole('button', { name: /sincronizar/i });
    expect(button).toBeInTheDocument();
  });

  it('RED: status transitions to success after sync completes', async () => {
    const { getSupabaseClient } = await import('@/lib/supabase/client');
    vi.mocked(getSupabaseClient).mockReturnValue(mockClient);

    const { getUserId } = await import('@/lib/supabase/sync');
    vi.mocked(getUserId).mockResolvedValue('test-user');

    const { pullScenarios } = await import('@/lib/supabase/sync');
    vi.mocked(pullScenarios).mockResolvedValue([]);

    const { resolveAllLWW } = await import('@/lib/supabase/sync');
    vi.mocked(resolveAllLWW).mockReturnValue({ winners: [], conflicts: [] });

    const { SyncPanel } = await import('@/components/ledger/SyncPanel');
    const user = userEvent.setup();

    render(<SyncPanel />);

    // Initial state: idle
    const button = screen.getByRole('button', { name: /sincronizar/i });
    expect(button).toBeEnabled();

    // Click to sync
    await act(async () => {
      await user.click(button);
    });

    // After async completes, should show success
    await waitFor(
      () => {
        expect(
          screen.getByRole('button', { name: /sincronizado/i }),
        ).toBeInTheDocument();
      },
      { timeout: 5000 },
    );
  });

  it('RED: sets conflict toast in store when LWW overwrites local changes', async () => {
    const { getSupabaseClient } = await import('@/lib/supabase/client');
    vi.mocked(getSupabaseClient).mockReturnValue(mockClient);

    const { getUserId } = await import('@/lib/supabase/sync');
    vi.mocked(getUserId).mockResolvedValue('test-user');

    const { pullScenarios } = await import('@/lib/supabase/sync');
    vi.mocked(pullScenarios).mockResolvedValue([
      { id: 's1', name: 'Remote', years: 20, data: {}, updated_at: '2024-06-15T10:00:00Z' },
    ]);

    const { resolveAllLWW } = await import('@/lib/supabase/sync');
    vi.mocked(resolveAllLWW).mockReturnValue({
      winners: [
        { id: 's1', name: 'Remote', years: 20, data: {}, updated_at: '2024-06-15T10:00:00Z' },
      ],
      conflicts: [
        { id: 's1', name: 'Remote', years: 20, data: {}, updated_at: '2024-06-15T10:00:00Z' },
      ],
    });

    const { SyncPanel } = await import('@/components/ledger/SyncPanel');
    const { useUiStore } = await import('@/stores/ui-store');
    const { useSyncStore } = await import('@/stores/sync-store');
    const user = userEvent.setup();

    render(<SyncPanel />);

    const button = screen.getByRole('button', { name: /sincronizar/i });
    await act(async () => {
      await user.click(button);
    });

    // Verify toast was set in the store
    await waitFor(() => {
      const toast = useUiStore.getState().toast;
      expect(toast).not.toBeNull();
      expect(toast?.message).toMatch(/tus cambios fueron sobrescritos/i);
      expect(toast?.type).toBe('warning');
    });

    // Verify conflict count was set
    expect(useSyncStore.getState().conflictCount).toBeGreaterThan(0);
  });

  it('RED: shows error state when sync fails', async () => {
    const { getSupabaseClient } = await import('@/lib/supabase/client');
    vi.mocked(getSupabaseClient).mockReturnValue(mockClient);

    const { getUserId } = await import('@/lib/supabase/sync');
    vi.mocked(getUserId).mockRejectedValue(new Error('Network error'));

    const { SyncPanel } = await import('@/components/ledger/SyncPanel');
    const user = userEvent.setup();

    render(<SyncPanel />);

    const button = screen.getByRole('button', { name: /sincronizar/i });
    await act(async () => {
      await user.click(button);
    });

    // Should show error state
    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /error de sincronización/i }),
      ).toBeInTheDocument();
    });
  });

  it('RED: conflict count is set in store when there are conflicts', async () => {
    const { getSupabaseClient } = await import('@/lib/supabase/client');
    vi.mocked(getSupabaseClient).mockReturnValue(mockClient);

    const { getUserId } = await import('@/lib/supabase/sync');
    vi.mocked(getUserId).mockResolvedValue('test-user');

    const { pullScenarios } = await import('@/lib/supabase/sync');
    vi.mocked(pullScenarios).mockResolvedValue([]);

    const { resolveAllLWW } = await import('@/lib/supabase/sync');
    vi.mocked(resolveAllLWW).mockReturnValue({
      winners: [],
      conflicts: [
        { id: 's1', name: 'Remote', years: 20, data: {}, updated_at: '2024-06-15T10:00:00Z' },
        { id: 's2', name: 'Remote 2', years: 10, data: {}, updated_at: '2024-06-15T10:00:00Z' },
      ],
    });

    const { SyncPanel } = await import('@/components/ledger/SyncPanel');
    const { useSyncStore } = await import('@/stores/sync-store');
    const user = userEvent.setup();

    render(<SyncPanel />);

    const button = screen.getByRole('button', { name: /sincronizar/i });
    await act(async () => {
      await user.click(button);
    });

    // Verify conflict count was set to 2
    await waitFor(() => {
      expect(useSyncStore.getState().conflictCount).toBe(2);
    });
  });
});
