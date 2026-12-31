import type { StoreKey } from '../../shared/ipc';
import { bridge } from './bridge';

/**
 * Debounced write-behind persistence. Stores call `save()` freely; writes are
 * coalesced per document and can be flushed synchronously-ish before shutdown.
 */

const pending = new Map<StoreKey, unknown>();
const timers = new Map<StoreKey, ReturnType<typeof setTimeout>>();
let onError: ((message: string) => void) | null = null;

export function setPersistenceErrorHandler(fn: (message: string) => void) {
  onError = fn;
}

async function write(key: StoreKey): Promise<void> {
  if (!pending.has(key)) return;
  const value = pending.get(key);
  pending.delete(key);
  try {
    await bridge().store.set(key, value);
  } catch (err) {
    console.error(`[persistence] failed to save ${key}`, err);
    onError?.(`Couldn't save ${key}. Your latest changes may not persist.`);
  }
}

export function save(key: StoreKey, value: unknown, delay = 300): void {
  pending.set(key, value);
  const t = timers.get(key);
  if (t) clearTimeout(t);
  timers.set(
    key,
    setTimeout(() => {
      timers.delete(key);
      void write(key);
    }, delay),
  );
}

/** Write every pending document immediately. */
export async function flushAll(): Promise<void> {
  for (const t of timers.values()) clearTimeout(t);
  timers.clear();
  await Promise.all([...pending.keys()].map((k) => write(k)));
}

export async function loadAll() {
  return bridge().store.load();
}
