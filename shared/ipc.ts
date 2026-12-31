/**
 * Contract shared by the main process, the preload bridge and the renderer.
 * Only plain data crosses this boundary.
 */

export const IPC = {
  storeLoad: 'store:load',
  storeSet: 'store:set',
  windowGetState: 'window:get-state',
  windowSetAlwaysOnTop: 'window:set-always-on-top',
  windowSetProgress: 'window:set-progress',
  windowClose: 'window:close',
  windowStateChanged: 'window:state-changed',
  appBeforeClose: 'app:before-close',
  appCloseReady: 'app:close-ready',
  appInfo: 'app:info',
  appOpenDataFolder: 'app:open-data-folder',
  appResetData: 'app:reset-data',
  notify: 'notify:show',
  bgList: 'backgrounds:list',
  bgImport: 'backgrounds:import',
  bgRemove: 'backgrounds:remove',
  musicList: 'music:list',
  musicImport: 'music:import',
  musicRemove: 'music:remove',
  musicReorder: 'music:reorder',
  musicClear: 'music:clear',
} as const;

/** Documents the renderer may persist. Anything else is rejected by main. */
export const STORE_KEYS = ['settings', 'tasks', 'timer', 'stats', 'player'] as const;
export type StoreKey = (typeof STORE_KEYS)[number];

export const MEDIA_SCHEME = 'pomo-media';

export interface WindowState {
  alwaysOnTop: boolean;
  minimizable: boolean;
}

export interface BackgroundImage {
  id: string;
  /** Original file name, for display only. */
  name: string;
  /** URL served by the media protocol. */
  url: string;
  addedAt: number;
}

export interface Track {
  id: string;
  title: string;
  artist: string | null;
  fileName: string;
  url: string;
  missing: boolean;
  addedAt: number;
}

export interface ImportResult<T> {
  added: T[];
  /** Human readable problems (unsupported files, copy failures…). */
  errors: string[];
}

export interface AppInfo {
  version: string;
  dataPath: string;
  platform: string;
  isPackaged: boolean;
}

export type StoreSnapshot = Partial<Record<StoreKey, unknown>>;

export interface PomodoroBridge {
  store: {
    load(): Promise<StoreSnapshot>;
    set(key: StoreKey, value: unknown): Promise<boolean>;
  };
  window: {
    getState(): Promise<WindowState>;
    setAlwaysOnTop(value: boolean): Promise<WindowState>;
    setProgress(fraction: number | null, mode?: 'normal' | 'paused'): void;
    close(): void;
    onStateChanged(cb: (state: WindowState) => void): () => void;
  };
  app: {
    info(): Promise<AppInfo>;
    openDataFolder(): Promise<void>;
    resetData(): Promise<boolean>;
    /** Main asks the renderer to flush state before quitting. */
    onBeforeClose(cb: () => void | Promise<void>): () => void;
  };
  notify(title: string, body: string): void;
  backgrounds: {
    list(): Promise<BackgroundImage[]>;
    import(): Promise<ImportResult<BackgroundImage>>;
    remove(id: string): Promise<BackgroundImage[]>;
  };
  music: {
    list(): Promise<Track[]>;
    import(): Promise<ImportResult<Track>>;
    remove(id: string): Promise<Track[]>;
    reorder(ids: string[]): Promise<Track[]>;
    clear(): Promise<Track[]>;
  };
}
