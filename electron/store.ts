import fs from 'node:fs';
import path from 'node:path';

/**
 * Tiny document store persisted as a single JSON file.
 * Writes are debounced and atomic (write temp file, then rename) so a crash
 * mid-write can never leave a truncated data file behind.
 */
export class JsonStore {
  private data: Record<string, unknown> = {};
  private saveTimer: NodeJS.Timeout | null = null;
  private dirty = false;

  constructor(private readonly file: string) {
    this.load();
  }

  get filePath(): string {
    return this.file;
  }

  private load(): void {
    let raw: string;
    try {
      raw = fs.readFileSync(this.file, 'utf8');
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== 'ENOENT') {
        console.error('[store] could not read data file', err);
      }
      return;
    }
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        this.data = parsed as Record<string, unknown>;
        return;
      }
      throw new Error('Data file root is not an object');
    } catch (err) {
      // Keep the corrupt file for inspection and start fresh instead of crashing.
      const backup = `${this.file}.corrupt-${Date.now()}`;
      console.error(`[store] data file is corrupt, moved to ${backup}`, err);
      try {
        fs.renameSync(this.file, backup);
      } catch {
        /* ignore */
      }
      this.data = {};
    }
  }

  get<T = unknown>(key: string): T | undefined {
    return this.data[key] as T | undefined;
  }

  snapshot(keys: readonly string[]): Record<string, unknown> {
    const out: Record<string, unknown> = {};
    for (const key of keys) {
      if (key in this.data) out[key] = this.data[key];
    }
    return out;
  }

  set(key: string, value: unknown): void {
    this.data[key] = value;
    this.scheduleSave();
  }

  clear(): void {
    this.data = {};
    this.scheduleSave();
  }

  private scheduleSave(): void {
    this.dirty = true;
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => this.flush(), 250);
  }

  /** Synchronously write pending changes. Safe to call repeatedly. */
  flush(): void {
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
    if (!this.dirty) return;
    try {
      fs.mkdirSync(path.dirname(this.file), { recursive: true });
      const tmp = `${this.file}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(this.data, null, 2), 'utf8');
      fs.renameSync(tmp, this.file);
      this.dirty = false;
    } catch (err) {
      console.error('[store] failed to write data file', err);
    }
  }
}
