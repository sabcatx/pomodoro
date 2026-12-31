import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { dialog, type BrowserWindow } from 'electron';
import { MEDIA_SCHEME, type BackgroundImage, type ImportResult, type Track } from '../shared/ipc';
import type { JsonStore } from './store';

/**
 * Owns the library of imported media.
 *
 * - Background images are COPIED into the app data folder so they keep working
 *   even if the original file is moved or deleted.
 * - Music files are REFERENCED by path (they can be large). Their existence is
 *   checked every time the playlist is listed, and missing files are flagged.
 *
 * The renderer only ever sees opaque ids and pomo-media:// URLs; it can never
 * ask the main process to read an arbitrary path.
 */

export const IMAGE_EXTENSIONS = ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp', 'avif'];
export const AUDIO_EXTENSIONS = ['mp3', 'wav', 'ogg', 'oga', 'flac', 'm4a', 'aac', 'opus', 'webm'];
const MAX_IMAGE_BYTES = 60 * 1024 * 1024;

interface StoredBackground {
  id: string;
  name: string;
  fileName: string;
  addedAt: number;
}

interface StoredTrack {
  id: string;
  path: string;
  title: string;
  artist: string | null;
  fileName: string;
  addedAt: number;
}

const BG_KEY = 'backgrounds';
const PLAYLIST_KEY = 'playlist';

const ext = (file: string) => path.extname(file).slice(1).toLowerCase();

function isStoredBackground(v: unknown): v is StoredBackground {
  const o = v as StoredBackground;
  return !!o && typeof o.id === 'string' && typeof o.fileName === 'string' && typeof o.name === 'string';
}

function isStoredTrack(v: unknown): v is StoredTrack {
  const o = v as StoredTrack;
  return !!o && typeof o.id === 'string' && typeof o.path === 'string' && typeof o.title === 'string';
}

export function parseTrackName(fileName: string): { title: string; artist: string | null } {
  const base = path.parse(fileName).name.replace(/_/g, ' ').trim();
  const idx = base.indexOf(' - ');
  if (idx > 0) {
    return { artist: base.slice(0, idx).trim(), title: base.slice(idx + 3).trim() || base };
  }
  return { artist: null, title: base || fileName };
}

export class MediaLibrary {
  constructor(
    private readonly store: JsonStore,
    private readonly backgroundsDir: string,
  ) {}

  // ---------- Backgrounds ----------

  private storedBackgrounds(): StoredBackground[] {
    const raw = this.store.get<unknown[]>(BG_KEY);
    return Array.isArray(raw) ? raw.filter(isStoredBackground) : [];
  }

  private toPublicBackground(b: StoredBackground): BackgroundImage {
    return {
      id: b.id,
      name: b.name,
      url: `${MEDIA_SCHEME}://bg/${encodeURIComponent(b.id)}`,
      addedAt: b.addedAt,
    };
  }

  listBackgrounds(): BackgroundImage[] {
    const all = this.storedBackgrounds();
    const present = all.filter((b) => fs.existsSync(path.join(this.backgroundsDir, b.fileName)));
    if (present.length !== all.length) this.store.set(BG_KEY, present);
    return present.map((b) => this.toPublicBackground(b));
  }

  async importBackgrounds(win: BrowserWindow | null): Promise<ImportResult<BackgroundImage>> {
    const options: Electron.OpenDialogOptions = {
      title: 'Import background images',
      properties: ['openFile', 'multiSelections'],
      filters: [{ name: 'Images', extensions: IMAGE_EXTENSIONS }],
    };
    const res = win ? await dialog.showOpenDialog(win, options) : await dialog.showOpenDialog(options);
    const result: ImportResult<BackgroundImage> = { added: [], errors: [] };
    if (res.canceled) return result;

    await fs.promises.mkdir(this.backgroundsDir, { recursive: true });
    const stored = this.storedBackgrounds();
    for (const src of res.filePaths) {
      const name = path.basename(src);
      const extension = ext(src);
      if (!IMAGE_EXTENSIONS.includes(extension)) {
        result.errors.push(`${name}: unsupported image type`);
        continue;
      }
      try {
        const stat = await fs.promises.stat(src);
        if (stat.size > MAX_IMAGE_BYTES) {
          result.errors.push(`${name}: file is larger than 60 MB`);
          continue;
        }
        const id = randomUUID();
        const fileName = `${id}.${extension}`;
        await fs.promises.copyFile(src, path.join(this.backgroundsDir, fileName));
        const entry: StoredBackground = { id, name, fileName, addedAt: Date.now() };
        stored.push(entry);
        result.added.push(this.toPublicBackground(entry));
      } catch (err) {
        result.errors.push(`${name}: ${(err as Error).message}`);
      }
    }
    this.store.set(BG_KEY, stored);
    return result;
  }

  async removeBackground(id: string): Promise<BackgroundImage[]> {
    const stored = this.storedBackgrounds();
    const target = stored.find((b) => b.id === id);
    if (target) {
      await fs.promises.rm(path.join(this.backgroundsDir, target.fileName), { force: true });
      this.store.set(
        BG_KEY,
        stored.filter((b) => b.id !== id),
      );
    }
    return this.listBackgrounds();
  }

  resolveBackground(id: string): string | null {
    const entry = this.storedBackgrounds().find((b) => b.id === id);
    if (!entry) return null;
    const full = path.resolve(this.backgroundsDir, entry.fileName);
    // Defence in depth: never serve outside the backgrounds folder.
    if (!full.startsWith(path.resolve(this.backgroundsDir) + path.sep)) return null;
    return full;
  }

  // ---------- Music ----------

  private storedTracks(): StoredTrack[] {
    const raw = this.store.get<unknown[]>(PLAYLIST_KEY);
    return Array.isArray(raw) ? raw.filter(isStoredTrack) : [];
  }

  private toPublicTrack(t: StoredTrack): Track {
    return {
      id: t.id,
      title: t.title,
      artist: t.artist,
      fileName: t.fileName,
      url: `${MEDIA_SCHEME}://track/${encodeURIComponent(t.id)}`,
      missing: !fs.existsSync(t.path),
      addedAt: t.addedAt,
    };
  }

  listTracks(): Track[] {
    return this.storedTracks().map((t) => this.toPublicTrack(t));
  }

  async importTracks(win: BrowserWindow | null): Promise<ImportResult<Track>> {
    const options: Electron.OpenDialogOptions = {
      title: 'Add music',
      properties: ['openFile', 'multiSelections'],
      filters: [{ name: 'Audio', extensions: AUDIO_EXTENSIONS }],
    };
    const res = win ? await dialog.showOpenDialog(win, options) : await dialog.showOpenDialog(options);
    const result: ImportResult<Track> = { added: [], errors: [] };
    if (res.canceled) return result;

    const stored = this.storedTracks();
    const known = new Set(stored.map((t) => path.resolve(t.path).toLowerCase()));
    for (const src of res.filePaths) {
      const fileName = path.basename(src);
      if (!AUDIO_EXTENSIONS.includes(ext(src))) {
        result.errors.push(`${fileName}: unsupported audio type`);
        continue;
      }
      const resolved = path.resolve(src);
      if (known.has(resolved.toLowerCase())) {
        result.errors.push(`${fileName}: already in playlist`);
        continue;
      }
      known.add(resolved.toLowerCase());
      const { title, artist } = parseTrackName(fileName);
      const entry: StoredTrack = { id: randomUUID(), path: resolved, title, artist, fileName, addedAt: Date.now() };
      stored.push(entry);
      result.added.push(this.toPublicTrack(entry));
    }
    this.store.set(PLAYLIST_KEY, stored);
    return result;
  }

  removeTrack(id: string): Track[] {
    this.store.set(
      PLAYLIST_KEY,
      this.storedTracks().filter((t) => t.id !== id),
    );
    return this.listTracks();
  }

  reorderTracks(ids: string[]): Track[] {
    const stored = this.storedTracks();
    const byId = new Map(stored.map((t) => [t.id, t]));
    const ordered: StoredTrack[] = [];
    for (const id of ids) {
      const t = byId.get(id);
      if (t) {
        ordered.push(t);
        byId.delete(id);
      }
    }
    // Any ids the renderer didn't mention keep their relative order at the end.
    ordered.push(...stored.filter((t) => byId.has(t.id)));
    this.store.set(PLAYLIST_KEY, ordered);
    return this.listTracks();
  }

  clearTracks(): Track[] {
    this.store.set(PLAYLIST_KEY, []);
    return [];
  }

  resolveTrack(id: string): string | null {
    return this.storedTracks().find((t) => t.id === id)?.path ?? null;
  }

  async wipe(): Promise<void> {
    await fs.promises.rm(this.backgroundsDir, { recursive: true, force: true });
  }
}
