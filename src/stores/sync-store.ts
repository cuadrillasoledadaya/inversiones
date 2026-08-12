import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';

export type SyncStatus = 'idle' | 'syncing' | 'success' | 'error';

export interface SyncState {
  status: SyncStatus;
  lastSyncAt: string | null;
  isConfigured: boolean;

  setStatus: (status: SyncStatus) => void;
  setLastSyncAt: (iso: string | null) => void;
  setConfigured: (yes: boolean) => void;
}

export const useSyncStore = create<SyncState>()(
  subscribeWithSelector((set) => ({
    status: 'idle',
    lastSyncAt: null,
    isConfigured: false,

    setStatus: (status) => set({ status }),
    setLastSyncAt: (iso) => set({ lastSyncAt: iso }),
    setConfigured: (yes) => set({ isConfigured: yes }),
  })),
);
