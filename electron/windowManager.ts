import path from 'node:path';
import { BrowserWindow, screen, type Rectangle } from 'electron';
import { IPC, type WindowState } from '../shared/ipc';
import type { JsonStore } from './store';

const WINDOW_KEY = 'window';
const DEFAULT_SIZE = { width: 400, height: 700 };
const MIN_SIZE = { width: 320, height: 480 };
const CLOSE_FLUSH_TIMEOUT_MS = 1500;

interface SavedBounds {
  x: number;
  y: number;
  width: number;
  height: number;
  maximized?: boolean;
}

function isSavedBounds(v: unknown): v is SavedBounds {
  const b = v as SavedBounds;
  return !!b && [b.x, b.y, b.width, b.height].every((n) => typeof n === 'number' && Number.isFinite(n));
}

/** Restore saved bounds only if they're still visible on a connected display. */
function initialBounds(store: JsonStore): Partial<Rectangle> & { maximized: boolean } {
  const saved = store.get(WINDOW_KEY);
  if (!isSavedBounds(saved)) return { ...DEFAULT_SIZE, maximized: false };
  const width = Math.max(MIN_SIZE.width, Math.round(saved.width));
  const height = Math.max(MIN_SIZE.height, Math.round(saved.height));
  const area = screen.getDisplayMatching({ x: saved.x, y: saved.y, width, height }).workArea;
  const visible =
    saved.x < area.x + area.width - 60 &&
    saved.x + width > area.x + 60 &&
    saved.y >= area.y - 10 &&
    saved.y < area.y + area.height - 40;
  if (!visible) return { width, height, maximized: false };
  return { x: Math.round(saved.x), y: Math.round(saved.y), width, height, maximized: !!saved.maximized };
}

export interface WindowManagerOptions {
  store: JsonStore;
  preloadPath: string;
  iconPath?: string;
  devServerUrl?: string;
  indexHtml: string;
  /** Called right before the window is destroyed during an approved close. */
  onBeforeDestroy: () => void;
}

/**
 * Creates and governs the single application window:
 *  - frameless, custom title bar, NO minimize button
 *  - native `minimizable: false` + a minimize-event guard
 *  - user-controlled always-on-top
 *  - close = quit, after giving the renderer a chance to persist state
 */
export class WindowManager {
  private win: BrowserWindow | null = null;
  private closeApproved = false;
  private closing = false;
  private boundsTimer: NodeJS.Timeout | null = null;

  constructor(private readonly opts: WindowManagerOptions) {}

  get window(): BrowserWindow | null {
    return this.win && !this.win.isDestroyed() ? this.win : null;
  }

  create(): BrowserWindow {
    const { store } = this.opts;
    const settings = store.get<{ alwaysOnTop?: unknown }>('settings');
    const alwaysOnTop = settings?.alwaysOnTop === true;
    const bounds = initialBounds(store);

    const win = new BrowserWindow({
      ...bounds,
      minWidth: MIN_SIZE.width,
      minHeight: MIN_SIZE.height,
      title: 'Pomodoro',
      icon: this.opts.iconPath,
      frame: false,
      show: false,
      backgroundColor: '#1a1420',
      minimizable: false,
      maximizable: true,
      fullscreenable: false,
      skipTaskbar: false,
      alwaysOnTop,
      webPreferences: {
        preload: this.opts.preloadPath,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        webSecurity: true,
        spellcheck: false,
        // The timer must keep ticking accurately when the window isn't focused.
        backgroundThrottling: false,
      },
    });
    this.win = win;
    if (alwaysOnTop) win.setAlwaysOnTop(true, 'floating');
    if (bounds.maximized) win.maximize();

    this.lockDownNavigation(win);
    this.guardMinimize(win);
    this.handleClose(win);
    this.trackBounds(win);

    win.on('always-on-top-changed', () => this.emitState());
    win.once('ready-to-show', () => win.show());

    if (this.opts.devServerUrl) void win.loadURL(this.opts.devServerUrl);
    else void win.loadFile(this.opts.indexHtml);
    return win;
  }

  getState(): WindowState {
    const win = this.window;
    return {
      alwaysOnTop: win ? win.isAlwaysOnTop() : false,
      minimizable: win ? win.isMinimizable() : false,
    };
  }

  setAlwaysOnTop(value: boolean): WindowState {
    const win = this.window;
    if (win) {
      // 'floating' keeps the window above normal app windows while still letting
      // the user interact freely with whatever is underneath.
      win.setAlwaysOnTop(value, 'floating');
      if (value) win.moveTop();
    }
    return this.getState();
  }

  setProgress(fraction: number | null, mode: 'normal' | 'paused' = 'normal'): void {
    const win = this.window;
    if (!win) return;
    if (fraction === null || !Number.isFinite(fraction)) win.setProgressBar(-1);
    else win.setProgressBar(Math.min(1, Math.max(0, fraction)), { mode });
  }

  /** Begin the close flow (same path as Alt+F4 / taskbar close). */
  requestClose(): void {
    this.window?.close();
  }

  private emitState(): void {
    this.window?.webContents.send(IPC.windowStateChanged, this.getState());
  }

  private lockDownNavigation(win: BrowserWindow): void {
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    win.webContents.on('will-navigate', (event, url) => {
      if (url !== win.webContents.getURL()) event.preventDefault();
    });
  }

  /**
   * `minimizable: false` removes the minimize box and system-menu entry, and stops
   * taskbar-click minimizing. If the OS (or a programmatic call) still minimizes us,
   * restore immediately. Nothing ever hides the window into a tray.
   */
  private guardMinimize(win: BrowserWindow): void {
    win.on('minimize', () => {
      setImmediate(() => {
        if (win.isDestroyed()) return;
        win.restore();
        win.show();
      });
    });
  }

  private handleClose(win: BrowserWindow): void {
    win.on('close', (event) => {
      if (this.closeApproved) return;
      event.preventDefault();
      if (this.closing) return;
      this.closing = true;

      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        this.saveBounds();
        this.opts.onBeforeDestroy();
        this.closeApproved = true;
        if (!win.isDestroyed()) win.close();
      };
      const timer = setTimeout(finish, CLOSE_FLUSH_TIMEOUT_MS);
      const onReady = (e: Electron.IpcMainEvent) => {
        if (e.sender === win.webContents) {
          win.webContents.ipc.removeListener(IPC.appCloseReady, onReady);
          finish();
        }
      };
      win.webContents.ipc.on(IPC.appCloseReady, onReady);
      if (win.webContents.isCrashed()) finish();
      else win.webContents.send(IPC.appBeforeClose);
    });
  }

  private trackBounds(win: BrowserWindow): void {
    const schedule = () => {
      if (this.boundsTimer) clearTimeout(this.boundsTimer);
      this.boundsTimer = setTimeout(() => this.saveBounds(), 400);
    };
    win.on('resize', schedule);
    win.on('move', schedule);
    win.on('maximize', schedule);
    win.on('unmaximize', schedule);
  }

  private saveBounds(): void {
    const win = this.window;
    if (!win || win.isMinimized()) return;
    const b = win.isMaximized() ? win.getNormalBounds() : win.getBounds();
    this.opts.store.set(WINDOW_KEY, { ...b, maximized: win.isMaximized() });
  }
}

export function resolveAppPaths(dirname: string) {
  return {
    preload: path.join(dirname, 'preload.js'),
    indexHtml: path.join(dirname, '../dist/index.html'),
  };
}
