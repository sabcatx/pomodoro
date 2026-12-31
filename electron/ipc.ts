import { app, ipcMain, Notification, shell, type IpcMainEvent, type IpcMainInvokeEvent } from 'electron';
import { IPC, STORE_KEYS, type AppInfo, type StoreKey } from '../shared/ipc';
import type { MediaLibrary } from './mediaLibrary';
import type { JsonStore } from './store';
import type { WindowManager } from './windowManager';

const MAX_DOC_BYTES = 2 * 1024 * 1024;

interface IpcDeps {
  store: JsonStore;
  library: MediaLibrary;
  windows: WindowManager;
  iconPath?: string;
}

const isStoreKey = (k: unknown): k is StoreKey => typeof k === 'string' && (STORE_KEYS as readonly string[]).includes(k);
const isId = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && v.length <= 100;
const clampText = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');

/** Registers every IPC handler. Each handler checks the sender and validates its input. */
export function registerIpc({ store, library, windows, iconPath }: IpcDeps): void {
  const fromMainWindow = (e: IpcMainEvent | IpcMainInvokeEvent) => {
    const win = windows.window;
    return !!win && e.sender === win.webContents;
  };

  const handle = <A extends unknown[], R>(channel: string, fn: (...args: A) => R | Promise<R>) => {
    ipcMain.handle(channel, (e, ...args) => {
      if (!fromMainWindow(e)) throw new Error('Unauthorized sender');
      return fn(...(args as A));
    });
  };
  const on = <A extends unknown[]>(channel: string, fn: (...args: A) => void) => {
    ipcMain.on(channel, (e, ...args) => {
      if (!fromMainWindow(e)) return;
      try {
        fn(...(args as A));
      } catch (err) {
        console.error(`[ipc] ${channel} failed`, err);
      }
    });
  };

  // ----- persistence -----
  handle(IPC.storeLoad, () => store.snapshot(STORE_KEYS));
  handle(IPC.storeSet, (key: unknown, value: unknown) => {
    if (!isStoreKey(key)) throw new Error(`Invalid store key: ${String(key)}`);
    let json: string;
    try {
      json = JSON.stringify(value);
    } catch {
      throw new Error('Value is not serializable');
    }
    if (json === undefined || json.length > MAX_DOC_BYTES) throw new Error('Value too large');
    store.set(key, JSON.parse(json));
    return true;
  });

  // ----- window -----
  handle(IPC.windowGetState, () => windows.getState());
  handle(IPC.windowSetAlwaysOnTop, (value: unknown) => {
    if (typeof value !== 'boolean') throw new Error('alwaysOnTop must be a boolean');
    return windows.setAlwaysOnTop(value);
  });
  on(IPC.windowSetProgress, (fraction: unknown, mode: unknown) => {
    const f = typeof fraction === 'number' ? fraction : null;
    windows.setProgress(f, mode === 'paused' ? 'paused' : 'normal');
  });
  on(IPC.windowClose, () => windows.requestClose());

  // ----- app -----
  handle(IPC.appInfo, (): AppInfo => ({
    version: app.getVersion(),
    dataPath: app.getPath('userData'),
    platform: process.platform,
    isPackaged: app.isPackaged,
  }));
  handle(IPC.appOpenDataFolder, async () => {
    await shell.openPath(app.getPath('userData'));
  });
  handle(IPC.appResetData, async () => {
    store.clear();
    await library.wipe();
    store.flush();
    return true;
  });

  on(IPC.notify, (title: unknown, body: unknown) => {
    if (!Notification.isSupported()) return;
    new Notification({
      title: clampText(title, 120) || 'Pomodoro',
      body: clampText(body, 300),
      icon: iconPath,
      silent: true, // the renderer plays its own (optional) completion sound
    }).show();
  });

  // ----- media library -----
  handle(IPC.bgList, () => library.listBackgrounds());
  handle(IPC.bgImport, () => library.importBackgrounds(windows.window));
  handle(IPC.bgRemove, (id: unknown) => {
    if (!isId(id)) throw new Error('Invalid id');
    return library.removeBackground(id);
  });

  handle(IPC.musicList, () => library.listTracks());
  handle(IPC.musicImport, () => library.importTracks(windows.window));
  handle(IPC.musicRemove, (id: unknown) => {
    if (!isId(id)) throw new Error('Invalid id');
    return library.removeTrack(id);
  });
  handle(IPC.musicReorder, (ids: unknown) => {
    if (!Array.isArray(ids) || ids.length > 5000 || !ids.every(isId)) throw new Error('Invalid id list');
    return library.reorderTracks(ids);
  });
  handle(IPC.musicClear, () => library.clearTracks());
}
