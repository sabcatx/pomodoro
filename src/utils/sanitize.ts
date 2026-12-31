import {
  DEFAULT_SETTINGS,
  type BackgroundSettings,
  type RepeatMode,
  type SessionMode,
  type Settings,
  type SoundTone,
} from '../types/settings';
import type { PlayerDoc, Stats, Task, TaskLogEntry, TasksDoc, TimerState } from '../types/models';
import { todayKey } from './format';

/**
 * Persisted data is untrusted: it may be from an older version, hand-edited, or
 * partially corrupt. Every loader below coerces input into a valid shape and falls
 * back to defaults field by field instead of throwing.
 */

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v);

export const num = (v: unknown, def: number, min: number, max: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : def;
export const int = (v: unknown, def: number, min: number, max: number) => Math.round(num(v, def, min, max));
export const bool = (v: unknown, def: boolean): boolean => (typeof v === 'boolean' ? v : def);
export const oneOf = <T extends string>(v: unknown, options: readonly T[], def: T): T =>
  typeof v === 'string' && (options as readonly string[]).includes(v) ? (v as T) : def;
export const str = (v: unknown, def: string, max = 500): string => (typeof v === 'string' ? v.slice(0, max) : def);

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;
export const color = (v: unknown, def: string): string => (typeof v === 'string' && HEX.test(v) ? v.toLowerCase() : def);

const MODES: readonly SessionMode[] = ['focus', 'shortBreak', 'longBreak'];
const TONES: readonly SoundTone[] = ['chime', 'bell', 'soft', 'digital'];
const REPEATS: readonly RepeatMode[] = ['off', 'all', 'one'];

export const DURATION_LIMITS: Record<SessionMode, [number, number]> = {
  focus: [1, 180],
  shortBreak: [1, 60],
  longBreak: [1, 120],
};

export function sanitizeBackground(raw: unknown): BackgroundSettings {
  const d = DEFAULT_SETTINGS.background;
  const b = isObj(raw) ? raw : {};
  const g = isObj(b.gradient) ? b.gradient : {};
  return {
    type: oneOf(b.type, ['image', 'solid', 'gradient'] as const, d.type),
    imageId: typeof b.imageId === 'string' && b.imageId.length <= 100 ? b.imageId : null,
    fit: oneOf(b.fit, ['cover', 'contain'] as const, d.fit),
    posX: num(b.posX, d.posX, 0, 100),
    posY: num(b.posY, d.posY, 0, 100),
    scale: num(b.scale, d.scale, 1, 3),
    opacity: num(b.opacity, d.opacity, 0.1, 1),
    blur: num(b.blur, d.blur, 0, 24),
    dim: num(b.dim, d.dim, 0, 0.8),
    solid: color(b.solid, d.solid),
    gradient: {
      from: color(g.from, d.gradient.from),
      to: color(g.to, d.gradient.to),
      angle: num(g.angle, d.gradient.angle, 0, 360),
    },
  };
}

export function sanitizeSettings(raw: unknown): Settings {
  const d = DEFAULT_SETTINGS;
  const s = isObj(raw) ? raw : {};
  const dur = isObj(s.durations) ? s.durations : {};
  const sound = isObj(s.sound) ? s.sound : {};
  const ap = isObj(s.appearance) ? s.appearance : {};
  const mu = isObj(s.music) ? s.music : {};
  const durations = {} as Record<SessionMode, number>;
  for (const m of MODES) {
    const [min, max] = DURATION_LIMITS[m];
    durations[m] = int(dur[m], d.durations[m], min, max);
  }
  return {
    version: 1,
    durations,
    longBreakInterval: int(s.longBreakInterval, d.longBreakInterval, 1, 12),
    autoStartBreaks: bool(s.autoStartBreaks, d.autoStartBreaks),
    autoStartFocus: bool(s.autoStartFocus, d.autoStartFocus),
    notifications: bool(s.notifications, d.notifications),
    sound: {
      enabled: bool(sound.enabled, d.sound.enabled),
      tone: oneOf(sound.tone, TONES, d.sound.tone),
      volume: num(sound.volume, d.sound.volume, 0, 1),
    },
    alwaysOnTop: bool(s.alwaysOnTop, d.alwaysOnTop),
    appearance: {
      accent: color(ap.accent, d.appearance.accent),
      textMode: oneOf(ap.textMode, ['auto', 'light', 'dark'] as const, d.appearance.textMode),
      showTasks: bool(ap.showTasks, d.appearance.showTasks),
      showMusic: bool(ap.showMusic, d.appearance.showMusic),
      reduceMotion: bool(ap.reduceMotion, d.appearance.reduceMotion),
    },
    background: sanitizeBackground(s.background),
    music: {
      volume: num(mu.volume, d.music.volume, 0, 1),
      shuffle: bool(mu.shuffle, d.music.shuffle),
      repeat: oneOf(mu.repeat, REPEATS, d.music.repeat),
      playOnFocus: bool(mu.playOnFocus, d.music.playOnFocus),
      pauseOnBreak: bool(mu.pauseOnBreak, d.music.pauseOnBreak),
      rememberPosition: bool(mu.rememberPosition, d.music.rememberPosition),
    },
  };
}

export function sanitizeTimer(raw: unknown, fallback: TimerState): TimerState {
  if (!isObj(raw)) return fallback;
  const durationMs = num(raw.durationMs, fallback.durationMs, 1000, 1000 * 60 * 60 * 12);
  const status = oneOf(raw.status, ['idle', 'running', 'paused'] as const, 'idle');
  const endsAt = typeof raw.endsAt === 'number' && Number.isFinite(raw.endsAt) ? raw.endsAt : null;
  return {
    mode: oneOf(raw.mode, MODES, fallback.mode),
    status: status === 'running' && endsAt === null ? 'paused' : status,
    durationMs,
    endsAt: status === 'running' ? endsAt : null,
    remainingMs: num(raw.remainingMs, durationMs, 0, durationMs),
    focusCount: int(raw.focusCount, 0, 0, 100),
  };
}

export function emptyStats(): Stats {
  return { totalFocusSessions: 0, totalFocusMs: 0, day: todayKey(), todayFocusSessions: 0, todayFocusMs: 0 };
}

export function sanitizeStats(raw: unknown): Stats {
  const s = isObj(raw) ? raw : {};
  const today = todayKey();
  const sameDay = s.day === today;
  return {
    totalFocusSessions: int(s.totalFocusSessions, 0, 0, 1e9),
    totalFocusMs: num(s.totalFocusMs, 0, 0, 1e15),
    day: today,
    todayFocusSessions: sameDay ? int(s.todayFocusSessions, 0, 0, 1e6) : 0,
    todayFocusMs: sameDay ? num(s.todayFocusMs, 0, 0, 1e12) : 0,
  };
}

export const MAX_TASK_LENGTH = 300;

function sanitizeTaskItem(r: unknown, seen: Set<string>): Task | null {
  if (!isObj(r) || typeof r.id !== 'string' || seen.has(r.id)) return null;
  const title = str(r.title, '', MAX_TASK_LENGTH).trim();
  if (!title) return null;
  seen.add(r.id);
  const done = bool(r.done, false);
  return {
    id: r.id,
    title,
    done,
    pomodoros: int(r.pomodoros, 0, 0, 10000),
    focusMs: num(r.focusMs, 0, 0, 1e12),
    pauseCount: int(r.pauseCount, 0, 0, 100000),
    createdAt: num(r.createdAt, Date.now(), 0, 8.64e15),
    completedAt: done && typeof r.completedAt === 'number' ? r.completedAt : null,
  };
}

function sanitizeLogEntry(r: unknown, seen: Set<string>): TaskLogEntry | null {
  const base = sanitizeTaskItem(r, seen);
  if (!base || !isObj(r)) return null;
  const createdDay =
    typeof r.createdDay === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.createdDay)
      ? r.createdDay
      : todayKey(new Date(base.createdAt));
  const archivedDay =
    typeof r.archivedDay === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.archivedDay)
      ? r.archivedDay
      : createdDay;
  return {
    ...base,
    createdDay,
    archivedDay,
    status: oneOf(r.status, ['completed', 'incomplete'] as const, base.done ? 'completed' : 'incomplete'),
  };
}

export function sanitizeTasks(raw: unknown): TasksDoc {
  const doc = isObj(raw) ? raw : {};
  const today = todayKey();
  const day = typeof doc.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(doc.day) ? doc.day : today;

  const itemSeen = new Set<string>();
  const items: Task[] = [];
  if (Array.isArray(doc.items)) {
    for (const r of doc.items) {
      const task = sanitizeTaskItem(r, itemSeen);
      if (task) items.push(task);
    }
  }

  const incompleteSeen = new Set<string>();
  const incomplete: Task[] = [];
  if (Array.isArray(doc.incomplete)) {
    for (const r of doc.incomplete) {
      const task = sanitizeTaskItem(r, incompleteSeen);
      if (task && !itemSeen.has(task.id)) incomplete.push({ ...task, done: false, completedAt: null });
    }
  }

  const logSeen = new Set<string>();
  const logs: TaskLogEntry[] = [];
  if (Array.isArray(doc.logs)) {
    for (const r of doc.logs) {
      const entry = sanitizeLogEntry(r, logSeen);
      if (entry) logs.push(entry);
    }
  }

  const activeId = typeof doc.activeId === 'string' && itemSeen.has(doc.activeId) ? doc.activeId : null;
  return { day, items, activeId, incomplete, logs };
}

export function sanitizePlayer(raw: unknown): PlayerDoc {
  const p = isObj(raw) ? raw : {};
  return {
    currentId: typeof p.currentId === 'string' ? p.currentId : null,
    position: num(p.position, 0, 0, 60 * 60 * 24),
  };
}
