import type { BackgroundImage, ImportResult, PomodoroBridge, StoreKey, StoreSnapshot, Track } from '../../shared/ipc';
import { STORE_KEYS } from '../../shared/ipc';
import { newId } from '../utils/format';

/**
 * Browser / mobile PWA implementation of PomodoroBridge.
 * - Settings, tasks, timer, stats, player state → localStorage
 * - Imported images and audio files → IndexedDB (as Blobs, served via object URLs)
 * - Notifications → Web Notification API (best effort)
 *
 * Used automatically whenever the app is opened outside Electron (iOS, Android, desktop web).
 */

const STORE_PREFIX = 'pomodoro:store:';
const DB_NAME = 'pomodoro-media';
const DB_VERSION = 1;
const BG_STORE = 'backgrounds';
const TRACK_STORE = 'tracks';
const TRACK_ORDER_KEY = 'pomodoro:playlist-order';

interface StoredBg {
  id: string;
  name: string;
  blob: Blob;
  addedAt: number;
}

interface StoredTrack {
  id: string;
  title: string;
  artist: string | null;
  fileName: string;
  blob: Blob;
  addedAt: number;
}

const objectUrls = new Map<string, string>();

function trackObjectUrl(id: string, blob: Blob): string {
  const existing = objectUrls.get(id);
  if (existing) return existing;
  const url = URL.createObjectURL(blob);
  objectUrls.set(id, url);
  return url;
}

function revokeObjectUrl(id: string): void {
  const url = objectUrls.get(id);
  if (url) {
    URL.revokeObjectURL(url);
    objectUrls.delete(id);
  }
}

function parseTrackName(fileName: string): { title: string; artist: string | null } {
  const base = fileName.replace(/\.[^.]+$/, '').replace(/_/g, ' ').trim();
  const idx = base.indexOf(' - ');
  if (idx > 0) {
    return { artist: base.slice(0, idx).trim(), title: base.slice(idx + 3).trim() || base };
  }
  return { artist: null, title: base || fileName };
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(BG_STORE)) db.createObjectStore(BG_STORE, { keyPath: 'id' });
      if (!db.objectStoreNames.contains(TRACK_STORE)) db.createObjectStore(TRACK_STORE, { keyPath: 'id' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB unavailable'));
  });
}

async function idbGetAll<T>(storeName: string): Promise<T[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const req = tx.objectStore(storeName).getAll();
    req.onsuccess = () => resolve((req.result as T[]) ?? []);
    req.onerror = () => reject(req.error);
  });
}

async function idbPut<T>(storeName: string, value: T): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).put(value);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function idbDelete(storeName: string, id: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function idbClear(storeName: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function pickFiles(accept: string): Promise<File[]> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.multiple = true;
    input.style.display = 'none';
    let settled = false;
    const finish = (files: File[]) => {
      if (settled) return;
      settled = true;
      input.remove();
      resolve(files);
    };
    input.addEventListener('change', () => finish(Array.from(input.files ?? [])));
    input.addEventListener('cancel', () => finish([]));
    document.body.appendChild(input);
    input.click();
  });
}

function readTrackOrder(): string[] {
  try {
    const raw = localStorage.getItem(TRACK_ORDER_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function writeTrackOrder(ids: string[]): void {
  try {
    localStorage.setItem(TRACK_ORDER_KEY, JSON.stringify(ids));
  } catch {
    /* ignore quota errors */
  }
}

function toPublicBg(b: StoredBg): BackgroundImage {
  return { id: b.id, name: b.name, url: trackObjectUrl(`bg:${b.id}`, b.blob), addedAt: b.addedAt };
}

function toPublicTrack(t: StoredTrack): Track {
  return {
    id: t.id,
    title: t.title,
    artist: t.artist,
    fileName: t.fileName,
    url: trackObjectUrl(`track:${t.id}`, t.blob),
    missing: false,
    addedAt: t.addedAt,
  };
}

async function listSortedTracks(): Promise<Track[]> {
  const all = await idbGetAll<StoredTrack>(TRACK_STORE);
  const order = readTrackOrder();
  const byId = new Map(all.map((t) => [t.id, t]));
  const ordered: StoredTrack[] = [];
  for (const id of order) {
    const t = byId.get(id);
    if (t) {
      ordered.push(t);
      byId.delete(id);
    }
  }
  for (const t of all) {
    if (byId.has(t.id)) ordered.push(t);
  }
  return ordered.map(toPublicTrack);
}

let cached: PomodoroBridge | null = null;

export function getWebBridge(): PomodoroBridge {
  if (cached) return cached;

  cached = {
    store: {
      load: async (): Promise<StoreSnapshot> => {
        const snap: StoreSnapshot = {};
        for (const key of STORE_KEYS) {
          try {
            const raw = localStorage.getItem(`${STORE_PREFIX}${key}`);
            if (raw !== null) snap[key] = JSON.parse(raw);
          } catch {
            /* ignore corrupt entry */
          }
        }
        return snap;
      },
      set: async (key: StoreKey, value: unknown): Promise<boolean> => {
        localStorage.setItem(`${STORE_PREFIX}${key}`, JSON.stringify(value));
        return true;
      },
    },

    window: {
      getState: async () => ({ alwaysOnTop: false, minimizable: true }),
      setAlwaysOnTop: async () => ({ alwaysOnTop: false, minimizable: true }),
      setProgress: () => {},
      close: () => {},
      onStateChanged: () => () => {},
    },

    app: {
      info: async () => ({
        version: '1.0.0',
        dataPath: 'Browser local storage (IndexedDB)',
        platform: navigator.platform || 'web',
        isPackaged: true,
      }),
      openDataFolder: async () => {},
      resetData: async () => {
        for (const key of STORE_KEYS) localStorage.removeItem(`${STORE_PREFIX}${key}`);
        localStorage.removeItem(TRACK_ORDER_KEY);
        for (const url of objectUrls.values()) URL.revokeObjectURL(url);
        objectUrls.clear();
        await Promise.all([idbClear(BG_STORE), idbClear(TRACK_STORE)]);
        return true;
      },
      onBeforeClose: (cb) => {
        const handler = () => void cb();
        window.addEventListener('pagehide', handler);
        window.addEventListener('beforeunload', handler);
        return () => {
          window.removeEventListener('pagehide', handler);
          window.removeEventListener('beforeunload', handler);
        };
      },
    },

    notify: (title: string, body: string) => {
      if (typeof Notification === 'undefined') return;
      const show = () => {
        try {
          new Notification(title, { body });
        } catch {
          /* iOS Safari restricts new Notification outside service worker */
        }
      };
      if (Notification.permission === 'granted') show();
      else if (Notification.permission === 'default') {
        void Notification.requestPermission().then((p) => p === 'granted' && show());
      }
    },

    backgrounds: {
      list: async () => (await idbGetAll<StoredBg>(BG_STORE)).map(toPublicBg),
      import: async (): Promise<ImportResult<BackgroundImage>> => {
        const files = await pickFiles('image/*');
        const result: ImportResult<BackgroundImage> = { added: [], errors: [] };
        for (const file of files) {
          if (file.size > 60 * 1024 * 1024) {
            result.errors.push(`${file.name}: file is larger than 60 MB`);
            continue;
          }
          try {
            const entry: StoredBg = { id: newId(), name: file.name, blob: file, addedAt: Date.now() };
            await idbPut(BG_STORE, entry);
            result.added.push(toPublicBg(entry));
          } catch (err) {
            result.errors.push(`${file.name}: ${(err as Error).message}`);
          }
        }
        return result;
      },
      remove: async (id: string) => {
        revokeObjectUrl(`bg:${id}`);
        await idbDelete(BG_STORE, id);
        return (await idbGetAll<StoredBg>(BG_STORE)).map(toPublicBg);
      },
    },

    music: {
      list: () => listSortedTracks(),
      import: async (): Promise<ImportResult<Track>> => {
        const files = await pickFiles('audio/*');
        const result: ImportResult<Track> = { added: [], errors: [] };
        const order = readTrackOrder();
        for (const file of files) {
          try {
            const { title, artist } = parseTrackName(file.name);
            const entry: StoredTrack = {
              id: newId(),
              title,
              artist,
              fileName: file.name,
              blob: file,
              addedAt: Date.now(),
            };
            await idbPut(TRACK_STORE, entry);
            order.push(entry.id);
            result.added.push(toPublicTrack(entry));
          } catch (err) {
            result.errors.push(`${file.name}: ${(err as Error).message}`);
          }
        }
        writeTrackOrder(order);
        return result;
      },
      remove: async (id: string) => {
        revokeObjectUrl(`track:${id}`);
        await idbDelete(TRACK_STORE, id);
        writeTrackOrder(readTrackOrder().filter((x) => x !== id));
        return listSortedTracks();
      },
      reorder: async (ids: string[]) => {
        writeTrackOrder(ids);
        return listSortedTracks();
      },
      clear: async () => {
        for (const [k, url] of objectUrls.entries()) {
          if (k.startsWith('track:')) {
            URL.revokeObjectURL(url);
            objectUrls.delete(k);
          }
        }
        writeTrackOrder([]);
        await idbClear(TRACK_STORE);
        return [];
      },
    },
  };

  return cached;
}
