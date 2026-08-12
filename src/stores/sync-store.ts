import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';

export type SyncStatus = 'idle' | 'syncing' | 'success' | 'error';

export interface SyncState {
  status: SyncStatus;
  lastSyncAt: string | null;
  isConfigured: boolean;
  conflictCount: number;

  setStatus: (status: SyncStatus) => void;
  setLastSyncAt: (iso: string | null) => void;
  setConfigured: (yes: boolean) => void;
  setConflictCount: (count: number) => void;
}

export const useSyncStore = create<SyncState>()(
  subscribeWithSelector((set) => ({
    status: 'idle',
    lastSyncAt: null,
    isConfigured: false,
    conflictCount: 0,

    setStatus: (status) => set({ status }),
    setLastSyncAt: (iso) => set({ lastSyncAt: iso }),
    setConfigured: (yes) => set({ isConfigured: yes }),
    setConflictCount: (count) => set({ conflictCount: count }),
  })),
);
