import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, type Settings } from '../../src/types/settings';
import {
  applySettings,
  complete,
  createTimer,
  freezeForShutdown,
  getProgress,
  getRemaining,
  isFinished,
  nextMode,
  pause,
  reset,
  restoreTimer,
  skip,
  start,
  switchMode,
} from '../../src/services/timerEngine';

const makeSettings = (overrides: Partial<Settings> = {}): Settings => ({
  ...DEFAULT_SETTINGS,
  ...overrides,
  durations: { ...DEFAULT_SETTINGS.durations, ...(overrides.durations ?? {}) },
});

describe('timerEngine', () => {
  it('starts, counts down using wall-clock endsAt, and pauses accurately', () => {
    const s = makeSettings({ durations: { focus: 25, shortBreak: 5, longBreak: 15 } });
    const t0 = 1_000_000;
    let t = createTimer(s);
    expect(t.remainingMs).toBe(25 * 60_000);
    expect(t.status).toBe('idle');

    t = start(t, t0);
    expect(t.status).toBe('running');
    expect(t.endsAt).toBe(t0 + 25 * 60_000);

    // Even if UI skipped rendering for 10 minutes, remaining is exact.
    expect(getRemaining(t, t0 + 10 * 60_000)).toBe(15 * 60_000);
    expect(getProgress(t, t0 + 10 * 60_000)).toBeCloseTo(0.4, 5);

    t = pause(t, t0 + 10 * 60_000);
    expect(t.status).toBe('paused');
    expect(t.endsAt).toBeNull();
    expect(t.remainingMs).toBe(15 * 60_000);

    // Time passes while paused — remaining does not move.
    expect(getRemaining(t, t0 + 20 * 60_000)).toBe(15 * 60_000);

    // Resume picks up from remaining.
    t = start(t, t0 + 20 * 60_000);
    expect(t.endsAt).toBe(t0 + 35 * 60_000);
    expect(isFinished(t, t0 + 34 * 60_000)).toBe(false);
    expect(isFinished(t, t0 + 35 * 60_000)).toBe(true);
  });

  it('cycles through short breaks and triggers long break after interval', () => {
    const s = makeSettings({ longBreakInterval: 4 });
    let t = createTimer(s);
    const now = 10_000;

    for (let i = 0; i < 3; i++) {
      expect(nextMode(t, s)).toBe('shortBreak');
      t = complete(t, s, now).state;
      expect(t.mode).toBe('shortBreak');
      expect(t.focusCount).toBe(i + 1);
      t = complete(t, s, now).state;
      expect(t.mode).toBe('focus');
    }

    // 4th focus session → long break
    expect(nextMode(t, s)).toBe('longBreak');
    const res = complete(t, s, now);
    expect(res.next).toBe('longBreak');
    expect(res.state.focusCount).toBe(4);

    // Completing long break resets cycle counter.
    const afterLong = complete(res.state, s, now).state;
    expect(afterLong.mode).toBe('focus');
    expect(afterLong.focusCount).toBe(0);
  });

  it('respects autoStartBreaks and autoStartFocus', () => {
    const s = makeSettings({ autoStartBreaks: true, autoStartFocus: false });
    const now = 5_000;
    const focusDone = complete(createTimer(s, 'focus'), s, now);
    expect(focusDone.autoStarted).toBe(true);
    expect(focusDone.state.status).toBe('running');

    const breakDone = complete(focusDone.state, s, now);
    expect(breakDone.autoStarted).toBe(false);
    expect(breakDone.state.status).toBe('idle');
  });

  it('reset, switchMode, skip, and applySettings behave correctly', () => {
    const s = makeSettings({ durations: { focus: 20, shortBreak: 5, longBreak: 15 } });
    let t = createTimer(s);
    t = start(t, 0);
    t = pause(t, 5_000);
    t = reset(t, s);
    expect(t.status).toBe('idle');
    expect(t.remainingMs).toBe(20 * 60_000);

    t = switchMode(t, 'shortBreak', s);
    expect(t.mode).toBe('shortBreak');
    expect(t.durationMs).toBe(5 * 60_000);

    t = skip(createTimer(s, 'focus'), s, 0);
    expect(t.mode).toBe('shortBreak');
    expect(t.focusCount).toBe(0); // skip does not increment focusCount

    const updated = makeSettings({ durations: { focus: 30, shortBreak: 5, longBreak: 15 } });
    const idleUpdated = applySettings(createTimer(s, 'focus'), updated);
    expect(idleUpdated.durationMs).toBe(30 * 60_000);
  });

  it('freezes running timer on shutdown and restores safely', () => {
    const s = makeSettings();
    const running = start(createTimer(s), 1000);
    const frozen = freezeForShutdown(running, 6000);
    expect(frozen.status).toBe('paused');
    expect(frozen.endsAt).toBeNull();
    expect(frozen.remainingMs).toBe(25 * 60_000 - 5000);

    // If a crash persisted a running timer with time left, restore pauses it.
    const recovered = restoreTimer(running, 6000);
    expect(recovered.status).toBe('paused');
    expect(recovered.remainingMs).toBe(25 * 60_000 - 5000);

    // If it expired while closed, reset to idle cleanly.
    const expired = restoreTimer(running, 1000 + 30 * 60_000);
    expect(expired.status).toBe('idle');
    expect(expired.remainingMs).toBe(25 * 60_000);
  });
});
