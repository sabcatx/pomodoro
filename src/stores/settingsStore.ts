import { create } from 'zustand';
import { DEFAULT_SETTINGS, type Settings } from '../types/settings';
import { sanitizeSettings } from '../utils/sanitize';
import { bridge } from '../services/bridge';
import { toast } from './uiStore';

type Section = 'sound' | 'appearance' | 'background' | 'music' | 'durations';

interface SettingsState {
  settings: Settings;
  hydrate: (raw: unknown) => void;
  /** Shallow top-level patch. Result is always re-validated. */
  patch: (partial: Partial<Settings>) => void;
  /** Patch one nested section, e.g. patchSection('music', { volume: 0.4 }). */
  patchSection: <K extends Section>(section: K, partial: Partial<Settings[K]>) => void;
  setAlwaysOnTop: (value: boolean) => Promise<void>;
  /** Sync from the native window (e.g. changed by the OS or the title bar). */
  syncAlwaysOnTop: (value: boolean) => void;
  resetToDefaults: () => void;
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  settings: DEFAULT_SETTINGS,
  hydrate: (raw) => set({ settings: sanitizeSettings(raw) }),
  patch: (partial) => set({ settings: sanitizeSettings({ ...get().settings, ...partial }) }),
  patchSection: (section, partial) => {
    const current = get().settings;
    set({ settings: sanitizeSettings({ ...current, [section]: { ...current[section], ...partial } }) });
  },
  setAlwaysOnTop: async (value) => {
    try {
      const state = await bridge().window.setAlwaysOnTop(value);
      get().syncAlwaysOnTop(state.alwaysOnTop);
    } catch (err) {
      console.error(err);
      toast("Couldn't change the Always on Top setting.", 'error');
    }
  },
  syncAlwaysOnTop: (value) => {
    if (get().settings.alwaysOnTop !== value) get().patch({ alwaysOnTop: value });
  },
  resetToDefaults: () => {
    const keep = get().settings.alwaysOnTop;
    set({ settings: { ...DEFAULT_SETTINGS, alwaysOnTop: keep } });
  },
}));

export const getSettings = () => useSettingsStore.getState().settings;
