import { create } from 'zustand';
import type { TimerState } from '../types/models';
import { DEFAULT_SETTINGS, type SessionMode } from '../types/settings';
import * as engine from '../services/timerEngine';
import { onSessionComplete, onSessionStart } from '../services/sessionEffects';
import { getSettings } from './settingsStore';
import { useTasksStore } from './tasksStore';

/** Last wall-clock time we accounted focus elapsed time to the active task. */
let lastFocusTrackAt: number | null = null;

function flushActiveFocusTime(timer: TimerState, now: number, resetAnchor: boolean): void {
  if (timer.mode !== 'focus' || timer.status !== 'running') {
    lastFocusTrackAt = null;
    return;
  }
  if (lastFocusTrackAt !== null) {
    // Clamp to endsAt so we never credit time after the session actually finished.
    const effectiveNow = timer.endsAt !== null ? Math.min(now, timer.endsAt) : now;
    const delta = effectiveNow - lastFocusTrackAt;
    if (delta > 0) useTasksStore.getState().addFocusTime(delta);
  }
  lastFocusTrackAt = resetAnchor ? now : null;
}

interface TimerStore {
  timer: TimerState;
  /** Last tick time; drives re-rendering of the countdown only. */
  now: number;
  hydrate: (t: TimerState) => void;
  start: () => void;
  pause: () => void;
  toggle: () => void;
  reset: () => void;
  skip: () => void;
  switchMode: (mode: SessionMode) => void;
  tick: () => void;
  applySettings: () => void;
  /** Commit any un-flushed focus time right before shutdown. */
  flushFocusTime: () => void;
}

export const useTimerStore = create<TimerStore>((set, get) => ({
  timer: engine.createTimer(DEFAULT_SETTINGS),
  now: Date.now(),
  hydrate: (t) => {
    lastFocusTrackAt = null;
    set({ timer: engine.restoreTimer(t, Date.now()), now: Date.now() });
  },
  start: () => {
    const now = Date.now();
    const before = get().timer;
    if (before.status === 'running') return;
    const timer = engine.start(before, now);
    lastFocusTrackAt = timer.mode === 'focus' ? now : null;
    set({ timer, now });
    onSessionStart(timer.mode);
  },
  pause: () => {
    const now = Date.now();
    const before = get().timer;
    if (before.status !== 'running') return;
    flushActiveFocusTime(before, now, false);
    if (before.mode === 'focus') useTasksStore.getState().recordPause();
    set({ timer: engine.pause(before, now), now });
  },
  toggle: () => (get().timer.status === 'running' ? get().pause() : get().start()),
  reset: () => {
    const now = Date.now();
    const before = get().timer;
    flushActiveFocusTime(before, now, false);
    set({ timer: engine.reset(before, getSettings()), now });
  },
  skip: () => {
    const now = Date.now();
    const before = get().timer;
    flushActiveFocusTime(before, now, false);
    const timer = engine.skip(before, getSettings(), now);
    lastFocusTrackAt = timer.status === 'running' && timer.mode === 'focus' ? now : null;
    set({ timer, now });
    if (timer.status === 'running') onSessionStart(timer.mode);
  },
  switchMode: (mode) => {
    const now = Date.now();
    const before = get().timer;
    flushActiveFocusTime(before, now, false);
    set({ timer: engine.switchMode(before, mode, getSettings()), now });
  },
  tick: () => {
    const now = Date.now();
    const current = get().timer;
    if (engine.isFinished(current, now)) {
      flushActiveFocusTime(current, now, false);
      const result = engine.complete(current, getSettings(), now);
      lastFocusTrackAt = result.state.status === 'running' && result.state.mode === 'focus' ? now : null;
      set({ timer: result.state, now });
      onSessionComplete(result, current.durationMs);
      return;
    }
    if (current.status === 'running' && current.mode === 'focus') {
      // Flush once per second to avoid unnecessary store churn on every 250ms tick.
      if (lastFocusTrackAt === null) lastFocusTrackAt = now;
      else if (now - lastFocusTrackAt >= 1000) flushActiveFocusTime(current, now, true);
    }
    set({ now });
  },
  applySettings: () => {
    const next = engine.applySettings(get().timer, getSettings());
    if (next !== get().timer) set({ timer: next });
  },
  flushFocusTime: () => {
    flushActiveFocusTime(get().timer, Date.now(), false);
  },
}));
