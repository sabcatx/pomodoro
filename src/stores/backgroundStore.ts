import { create } from 'zustand';
import type { BackgroundImage } from '../../shared/ipc';
import { bridge } from '../services/bridge';
import { getSettings, useSettingsStore } from './settingsStore';
import { toast } from './uiStore';

interface BackgroundState {
  images: BackgroundImage[];
  loaded: boolean;
  busy: boolean;
  load: () => Promise<void>;
  importImages: () => Promise<void>;
  remove: (id: string) => Promise<void>;
  select: (id: string) => void;
  /** Called when the active image fails to load (deleted from disk, corrupt…). */
  reportBroken: (id: string) => Promise<void>;
}

export const useBackgroundStore = create<BackgroundState>((set, get) => ({
  images: [],
  loaded: false,
  busy: false,

  load: async () => {
    try {
      const images = await bridge().backgrounds.list();
      set({ images, loaded: true });
      const bg = getSettings().background;
      if (bg.type === 'image' && bg.imageId && !images.some((i) => i.id === bg.imageId)) {
        useSettingsStore.getState().patchSection('background', { type: 'gradient', imageId: null });
        toast('Your background image could not be found, so the gradient was restored.', 'error');
      }
    } catch (err) {
      console.error(err);
      set({ loaded: true });
      toast("Couldn't load background images.", 'error');
    }
  },

  importImages: async () => {
    set({ busy: true });
    try {
      const res = await bridge().backgrounds.import();
      if (res.added.length) {
        set({ images: await bridge().backgrounds.list() });
        get().select(res.added[res.added.length - 1].id);
        toast(res.added.length > 1 ? `Imported ${res.added.length} images` : 'Background updated', 'success');
      }
      if (res.errors.length) toast(res.errors.slice(0, 2).join(' · '), 'error');
    } catch (err) {
      console.error(err);
      toast("Couldn't import the image.", 'error');
    } finally {
      set({ busy: false });
    }
  },

  remove: async (id) => {
    try {
      const images = await bridge().backgrounds.remove(id);
      set({ images });
      const bg = getSettings().background;
      if (bg.imageId === id) {
        const fallback = images[images.length - 1];
        useSettingsStore
          .getState()
          .patchSection('background', fallback ? { imageId: fallback.id } : { type: 'gradient', imageId: null });
      }
    } catch (err) {
      console.error(err);
      toast("Couldn't remove the image.", 'error');
    }
  },

  select: (id) => {
    useSettingsStore.getState().patchSection('background', { type: 'image', imageId: id });
  },

  reportBroken: async (id) => {
    const images = await bridge()
      .backgrounds.list()
      .catch(() => get().images.filter((i) => i.id !== id));
    set({ images });
    if (getSettings().background.imageId === id) {
      useSettingsStore.getState().patchSection('background', { type: 'gradient', imageId: null });
      toast("The background image couldn't be loaded, so the gradient was restored.", 'error');
    }
  },
}));
