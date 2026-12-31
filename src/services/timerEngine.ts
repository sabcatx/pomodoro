import type { SessionMode, Settings } from '../types/settings';
import type { TimerState } from '../types/models';

/**
 * Pure Pomodoro state machine. No timers, no side effects: every function takes
 * the current wall-clock time explicitly, so the countdown stays accurate no matter
 * how often (or how late) the UI renders.
 */

export const minutesToMs = (m: number) => Math.round(m * 60_000);

export function durationFor(mode: SessionMode, settings: Settings): number {
  return minutesToMs(settings.durations[mode]);
}

export function createTimer(settings: Settings, mode: SessionMode = 'focus'): TimerState {
  const d = durationFor(mode, settings);
  return { mode, status: 'idle', durationMs: d, endsAt: null, remainingMs: d, focusCount: 0 };
}

export function getRemaining(t: TimerState, now: number): number {
  if (t.status === 'running' && t.endsAt !== null) return Math.max(0, t.endsAt - now);
  return Math.max(0, t.remainingMs);
}

export function getProgress(t: TimerState, now: number): number {
  if (t.durationMs <= 0) return 0;
  return Math.min(1, Math.max(0, 1 - getRemaining(t, now) / t.durationMs));
}

export function isFinished(t: TimerState, now: number): boolean {
  return t.status === 'running' && getRemaining(t, now) <= 0;
}

export function start(t: TimerState, now: number): TimerState {
  if (t.status === 'running') return t;
  const remaining = t.remainingMs > 0 ? t.remainingMs : t.durationMs;
  return { ...t, status: 'running', endsAt: now + remaining, remainingMs: remaining };
}

export function pause(t: TimerState, now: number): TimerState {
  if (t.status !== 'running') return t;
  return { ...t, status: 'paused', remainingMs: getRemaining(t, now), endsAt: null };
}

export function reset(t: TimerState, settings: Settings): TimerState {
  const d = durationFor(t.mode, settings);
  return { ...t, status: 'idle', durationMs: d, remainingMs: d, endsAt: null };
}

export function switchMode(t: TimerState, mode: SessionMode, settings: Settings): TimerState {
  return reset({ ...t, mode }, settings);
}

/** Which session follows `t.mode`, assuming the current one is completed. */
export function nextMode(t: TimerState, settings: Settings): SessionMode {
  if (t.mode !== 'focus') return 'focus';
  const interval = Math.max(1, settings.longBreakInterval);
  return (t.focusCount + 1) % interval === 0 ? 'longBreak' : 'shortBreak';
}

export interface CompletionResult {
  state: TimerState;
  finished: SessionMode;
  next: SessionMode;
  autoStarted: boolean;
}

/** Finish the current session and move to the next one (auto-starting if configured). */
export function complete(t: TimerState, settings: Settings, now: number): CompletionResult {
  const finished = t.mode;
  const next = nextMode(t, settings);
  let focusCount = t.focusCount;
  if (finished === 'focus') focusCount += 1;
  if (finished === 'longBreak') focusCount = 0;

  const autoStart = next === 'focus' ? settings.autoStartFocus : settings.autoStartBreaks;
  const d = durationFor(next, settings);
  const base: TimerState = { mode: next, status: 'idle', durationMs: d, remainingMs: d, endsAt: null, focusCount };
  return {
    state: autoStart ? start(base, now) : base,
    finished,
    next,
    autoStarted: autoStart,
  };
}

/** Skip to the next session without counting the current one as completed. */
export function skip(t: TimerState, settings: Settings, now: number): TimerState {
  const next = nextMode(t, settings);
  const focusCount = t.mode === 'longBreak' ? 0 : t.focusCount;
  const d = durationFor(next, settings);
  const base: TimerState = { mode: next, status: 'idle', durationMs: d, remainingMs: d, endsAt: null, focusCount };
  return t.status === 'running' ? start(base, now) : base;
}

/** When durations change: idle timers pick up the new length immediately; active ones keep theirs. */
export function applySettings(t: TimerState, settings: Settings): TimerState {
  const interval = Math.max(1, settings.longBreakInterval);
  // If the long-break interval shrank below the current count, wrap the cycle.
  const focusCount = t.focusCount >= interval ? t.focusCount % interval : t.focusCount;
  if (t.status === 'idle') {
    const d = durationFor(t.mode, settings);
    if (d !== t.durationMs || focusCount !== t.focusCount) {
      return { ...t, durationMs: d, remainingMs: d, focusCount };
    }
    return t;
  }
  return focusCount !== t.focusCount ? { ...t, focusCount } : t;
}

/**
 * State to persist on shutdown: a running timer is stored as paused with the time
 * that was left, so nothing silently "completes" while the app is closed.
 */
export function freezeForShutdown(t: TimerState, now: number): TimerState {
  return pause(t, now);
}

/** Bring a persisted timer back to life after a restart (or crash). */
export function restoreTimer(t: TimerState, now: number): TimerState {
  if (t.status !== 'running') return t;
  const remaining = t.endsAt === null ? t.remainingMs : t.endsAt - now;
  if (remaining > 0) return { ...t, status: 'paused', remainingMs: remaining, endsAt: null };
  return { ...t, status: 'idle', remainingMs: t.durationMs, endsAt: null };
}
