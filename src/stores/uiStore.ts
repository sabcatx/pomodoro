import { create } from 'zustand';
import { newId } from '../utils/format';

export type ToastKind = 'info' | 'success' | 'error';
export interface Toast {
  id: string;
  message: string;
  kind: ToastKind;
}

export type Panel = 'none' | 'settings' | 'playlist' | 'incomplete' | 'logs';

interface UiState {
  toasts: Toast[];
  panel: Panel;
  tasksCollapsed: boolean;
  pushToast: (message: string, kind?: ToastKind, ttlMs?: number) => void;
  dismissToast: (id: string) => void;
  setPanel: (panel: Panel) => void;
  togglePanel: (panel: Exclude<Panel, 'none'>) => void;
  setTasksCollapsed: (v: boolean) => void;
}

export const useUiStore = create<UiState>((set, get) => ({
  toasts: [],
  panel: 'none',
  tasksCollapsed: false,
  pushToast: (message, kind = 'info', ttlMs = 4200) => {
    const id = newId();
    // De-duplicate identical messages that arrive in bursts.
    if (get().toasts.some((t) => t.message === message)) return;
    set((s) => ({ toasts: [...s.toasts.slice(-3), { id, message, kind }] }));
    setTimeout(() => get().dismissToast(id), ttlMs);
  },
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
  setPanel: (panel) => set({ panel }),
  togglePanel: (panel) => set((s) => ({ panel: s.panel === panel ? 'none' : panel })),
  setTasksCollapsed: (tasksCollapsed) => set({ tasksCollapsed }),
}));

export const toast = (message: string, kind?: ToastKind) => useUiStore.getState().pushToast(message, kind);
