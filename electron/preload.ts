import { contextBridge, ipcRenderer } from 'electron';
import { IPC, type PomodoroBridge, type StoreKey, type WindowState } from '../shared/ipc';

/**
 * The only surface the renderer can use to talk to the main process.
 * Each method maps to one whitelisted IPC channel; no raw ipcRenderer access is exposed.
 */
const bridge: PomodoroBridge = {
  store: {
    load: () => ipcRenderer.invoke(IPC.storeLoad),
    set: (key: StoreKey, value: unknown) => ipcRenderer.invoke(IPC.storeSet, key, value),
  },
  window: {
    getState: () => ipcRenderer.invoke(IPC.windowGetState),
    setAlwaysOnTop: (value: boolean) => ipcRenderer.invoke(IPC.windowSetAlwaysOnTop, value),
    setProgress: (fraction, mode) => ipcRenderer.send(IPC.windowSetProgress, fraction, mode),
    close: () => ipcRenderer.send(IPC.windowClose),
    onStateChanged: (cb) => {
      const listener = (_e: Electron.IpcRendererEvent, state: WindowState) => cb(state);
      ipcRenderer.on(IPC.windowStateChanged, listener);
      return () => ipcRenderer.removeListener(IPC.windowStateChanged, listener);
    },
  },
  app: {
    info: () => ipcRenderer.invoke(IPC.appInfo),
    openDataFolder: () => ipcRenderer.invoke(IPC.appOpenDataFolder),
    resetData: () => ipcRenderer.invoke(IPC.appResetData),
    onBeforeClose: (cb) => {
      const listener = async () => {
        try {
          await cb();
        } finally {
          ipcRenderer.send(IPC.appCloseReady);
        }
      };
      ipcRenderer.on(IPC.appBeforeClose, listener);
      return () => ipcRenderer.removeListener(IPC.appBeforeClose, listener);
    },
  },
  notify: (title: string, body: string) => ipcRenderer.send(IPC.notify, title, body),
  backgrounds: {
    list: () => ipcRenderer.invoke(IPC.bgList),
    import: () => ipcRenderer.invoke(IPC.bgImport),
    remove: (id: string) => ipcRenderer.invoke(IPC.bgRemove, id),
  },
  music: {
    list: () => ipcRenderer.invoke(IPC.musicList),
    import: () => ipcRenderer.invoke(IPC.musicImport),
    remove: (id: string) => ipcRenderer.invoke(IPC.musicRemove, id),
    reorder: (ids: string[]) => ipcRenderer.invoke(IPC.musicReorder, ids),
    clear: () => ipcRenderer.invoke(IPC.musicClear),
  },
};

contextBridge.exposeInMainWorld('pomodoro', bridge);
