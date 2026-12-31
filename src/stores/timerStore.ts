import { create } from 'zustand';
import type { TimerState } from '../types/models';
import type { SessionMode } from '../types/settings';
import * as engine from '../services/timerEngine';
import { onSessionComplete, onSessionStart } from '../services/sessionEffects';
import { getSettings } from './settingsStore';
import { DEFAULT_SETTINGS } from '../types/settings';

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
}

export const useTimerStore = create<TimerStore>((set, get) => ({
  timer: engine.createTimer(DEFAULT_SETTINGS),
  now: Date.now(),
  hydrate: (t) => set({ timer: engine.restoreTimer(t, Date.now()), now: Date.now() }),
  start: () => {
    const now = Date.now();
    const before = get().timer;
    if (before.status === 'running') return;
    const timer = engine.start(before, now);
    set({ timer, now });
    onSessionStart(timer.mode);
  },
  pause: () => {
    const now = Date.now();
    set({ timer: engine.pause(get().timer, now), now });
  },
  toggle: () => (get().timer.status === 'running' ? get().pause() : get().start()),
  reset: () => set({ timer: engine.reset(get().timer, getSettings()), now: Date.now() }),
  skip: () => {
    const now = Date.now();
    const timer = engine.skip(get().timer, getSettings(), now);
    set({ timer, now });
    if (timer.status === 'running') onSessionStart(timer.mode);
  },
  switchMode: (mode) => set({ timer: engine.switchMode(get().timer, mode, getSettings()), now: Date.now() }),
  tick: () => {
    const now = Date.now();
    const current = get().timer;
    if (engine.isFinished(current, now)) {
      const result = engine.complete(current, getSettings(), now);
      set({ timer: result.state, now });
      onSessionComplete(result, current.durationMs);
      return;
    }
    set({ now });
  },
  applySettings: () => {
    const next = engine.applySettings(get().timer, getSettings());
    if (next !== get().timer) set({ timer: next });
  },
}));
