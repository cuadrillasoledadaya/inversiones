import { create } from 'zustand';

export interface ToastMessage {
  message: string;
  type: 'info' | 'success' | 'error' | 'warning';
}

export interface UiState {
  sidebarOpen: boolean;
  lastFocusedField: string | null;
  toast: ToastMessage | null;

  toggleSidebar: () => void;
  setLastFocusedField: (field: string | null) => void;
  showToast: (toast: ToastMessage) => void;
  dismissToast: () => void;
}

export const useUiStore = create<UiState>()((set) => ({
  sidebarOpen: false,
  lastFocusedField: null,
  toast: null,

  toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
  setLastFocusedField: (field) => set({ lastFocusedField: field }),
  showToast: (toast) => set({ toast }),
  dismissToast: () => set({ toast: null }),
}));
