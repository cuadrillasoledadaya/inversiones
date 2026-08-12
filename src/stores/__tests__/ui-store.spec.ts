import { describe, it, expect } from 'vitest';
import { useUiStore } from '../ui-store';

describe('UI store (Task 2.3)', () => {
  it('has default state', () => {
    const state = useUiStore.getState();
    expect(state.sidebarOpen).toBe(false);
    expect(state.lastFocusedField).toBeNull();
    expect(state.toast).toBeNull();
  });

  it('toggles sidebar', () => {
    useUiStore.getState().toggleSidebar();
    expect(useUiStore.getState().sidebarOpen).toBe(true);
    useUiStore.getState().toggleSidebar();
    expect(useUiStore.getState().sidebarOpen).toBe(false);
  });

  it('sets last focused field', () => {
    useUiStore.getState().setLastFocusedField('years-input');
    expect(useUiStore.getState().lastFocusedField).toBe('years-input');
  });

  it('shows and dismisses toast', () => {
    useUiStore.getState().showToast({ message: 'Hello', type: 'info' });
    expect(useUiStore.getState().toast).toEqual({ message: 'Hello', type: 'info' });
    useUiStore.getState().dismissToast();
    expect(useUiStore.getState().toast).toBeNull();
  });

  it('is NOT in Dexie schema', async () => {
    const { db } = await import('@/lib/db/dexie');
    const tableNames = db.tables.map((t) => t.name);
    expect(tableNames).not.toContain('uiState');
    expect(tableNames).not.toContain('ui');
  });
});
