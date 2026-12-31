import { describe, expect, it } from 'vitest';
import { sanitizeSettings, sanitizeStats, sanitizeTasks, sanitizeTimer } from '../../src/utils/sanitize';
import { DEFAULT_SETTINGS } from '../../src/types/settings';
import { createTimer } from '../../src/services/timerEngine';
import { todayKey } from '../../src/utils/format';

describe('sanitize', () => {
  it('falls back gracefully on corrupt settings and clamps bounds', () => {
    const res = sanitizeSettings({
      durations: { focus: 9999, shortBreak: -5, longBreak: 'bad' },
      longBreakInterval: 0,
      alwaysOnTop: 'yes',
      background: { type: 'invalid', posX: 150, scale: 99, solid: 'not-a-hex' },
    });
    expect(res.durations.focus).toBe(180);
    expect(res.durations.shortBreak).toBe(1);
    expect(res.durations.longBreak).toBe(DEFAULT_SETTINGS.durations.longBreak);
    expect(res.longBreakInterval).toBe(1);
    expect(res.alwaysOnTop).toBe(false);
    expect(res.background.type).toBe(DEFAULT_SETTINGS.background.type);
    expect(res.background.posX).toBe(100);
    expect(res.background.scale).toBe(3);
    expect(res.background.solid).toBe(DEFAULT_SETTINGS.background.solid);
  });

  it('deduplicates and cleans tasks, clearing invalid activeId', () => {
    const res = sanitizeTasks({
      activeId: 'missing',
      items: [
        { id: '1', title: '  Write spec  ', done: false, pomodoros: 2 },
        { id: '1', title: 'Duplicate', done: false },
        { id: '2', title: '   ', done: false },
        { id: '3', title: 'Done task', done: true, completedAt: 123 },
      ],
    });
    expect(res.items).toHaveLength(2);
    expect(res.items[0].title).toBe('Write spec');
    expect(res.items[0].pomodoros).toBe(2);
    expect(res.items[1].done).toBe(true);
    expect(res.activeId).toBeNull();
  });

  it('resets today counters when day changes', () => {
    const old = sanitizeStats({
      totalFocusSessions: 10,
      totalFocusMs: 1000,
      day: '2020-01-01',
      todayFocusSessions: 5,
      todayFocusMs: 500,
    });
    expect(old.totalFocusSessions).toBe(10);
    expect(old.day).toBe(todayKey());
    expect(old.todayFocusSessions).toBe(0);
    expect(old.todayFocusMs).toBe(0);
  });

  it('converts running timer with null endsAt to paused', () => {
    const fallback = createTimer(DEFAULT_SETTINGS);
    const t = sanitizeTimer({ mode: 'focus', status: 'running', endsAt: null, durationMs: 60000, remainingMs: 30000 }, fallback);
    expect(t.status).toBe('paused');
  });
});
