import { create } from 'zustand';
import type { Stats } from '../types/models';
import { emptyStats, sanitizeStats } from '../utils/sanitize';
import { todayKey } from '../utils/format';

interface StatsState {
  stats: Stats;
  hydrate: (raw: unknown) => void;
  recordFocus: (durationMs: number) => void;
  /** Roll the "today" counters over after midnight. */
  rollDay: () => void;
  reset: () => void;
}

export const useStatsStore = create<StatsState>((set, get) => ({
  stats: emptyStats(),
  hydrate: (raw) => set({ stats: sanitizeStats(raw) }),
  rollDay: () => {
    const today = todayKey();
    const s = get().stats;
    if (s.day !== today) set({ stats: { ...s, day: today, todayFocusSessions: 0, todayFocusMs: 0 } });
  },
  recordFocus: (durationMs) => {
    get().rollDay();
    const s = get().stats;
    set({
      stats: {
        ...s,
        totalFocusSessions: s.totalFocusSessions + 1,
        totalFocusMs: s.totalFocusMs + durationMs,
        todayFocusSessions: s.todayFocusSessions + 1,
        todayFocusMs: s.todayFocusMs + durationMs,
      },
    });
  },
  reset: () => set({ stats: emptyStats() }),
}));
