import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { app, BrowserWindow, session } from 'electron';
import { registerIpc } from './ipc';
import { MediaLibrary } from './mediaLibrary';
import { handleMediaProtocol, registerMediaScheme } from './mediaProtocol';
import { JsonStore } from './store';
import { resolveAppPaths, WindowManager } from './windowManager';

const currentDir = typeof __dirname !== 'undefined' ? __dirname : path.dirname(fileURLToPath(import.meta.url));

// Allows isolated test runs / portable data folders. Must run before anything reads userData.
if (process.env.POMODORO_USER_DATA) {
  app.setPath('userData', path.resolve(process.env.POMODORO_USER_DATA));
}

app.setAppUserModelId('com.pomodoro.desktop');
registerMediaScheme();

// One window, one instance: a second launch just focuses the running app.
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  let windows: WindowManager | null = null;
  let store: JsonStore | null = null;

  app.on('second-instance', () => {
    const win = windows?.window;
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.show();
    win.focus();
  });

  app.whenReady().then(() => {
    const userData = app.getPath('userData');
    store = new JsonStore(path.join(userData, 'pomodoro-data.json'));
    const library = new MediaLibrary(store, path.join(userData, 'backgrounds'));
    const { preload, indexHtml } = resolveAppPaths(currentDir);
    const iconPath = app.isPackaged
      ? path.join(process.resourcesPath, 'icon.png')
      : path.join(currentDir, '../build/icon.png');

    // The renderer never needs device permissions.
    session.defaultSession.setPermissionRequestHandler((_wc, _permission, callback) => callback(false));

    handleMediaProtocol(library);

    const s = store;
    windows = new WindowManager({
      store: s,
      preloadPath: preload,
      iconPath,
      devServerUrl: process.env.VITE_DEV_SERVER_URL,
      indexHtml,
      onBeforeDestroy: () => s.flush(),
    });
    registerIpc({ store: s, library, windows, iconPath });
    windows.create();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) windows?.create();
    });
  });

  // Closing the window terminates the app. There is no tray and no hidden background mode.
  app.on('window-all-closed', () => app.quit());
  app.on('before-quit', () => store?.flush());
  app.on('will-quit', () => store?.flush());
}
