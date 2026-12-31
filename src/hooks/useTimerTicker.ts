import { useEffect, useRef } from 'react';
import { useTimerStore } from '../stores/timerStore';
import { useStatsStore } from '../stores/statsStore';
import { useTasksStore } from '../stores/tasksStore';
import { getProgress, getRemaining } from '../services/timerEngine';
import { bridge } from '../services/bridge';
import { formatClock } from '../utils/format';
import { SESSION_LABELS } from '../types/settings';

/**
 * Drives the countdown. Ticks only trigger re-renders; the actual remaining time
 * is always derived from the absolute end timestamp, so a delayed or skipped tick
 * never makes the timer drift.
 */
export function useTimerTicker(): void {
  const lastProgress = useRef<string>('');

  useEffect(() => {
    const tick = () => useTimerStore.getState().tick();
    const id = window.setInterval(tick, 250);
    // Catch up immediately when the window becomes visible/focused again.
    const onVisible = () => tick();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    // Day roll-over for "today" statistics and daily task logs.
    const dayId = window.setInterval(() => {
      useStatsStore.getState().rollDay();
      useTasksStore.getState().rollDay();
    }, 60_000);
    return () => {
      window.clearInterval(id);
      window.clearInterval(dayId);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
    };
  }, []);

  // Mirror progress to the window title and the Windows taskbar button.
  useEffect(
    () =>
      useTimerStore.subscribe(({ timer, now }) => {
        const remaining = getRemaining(timer, now);
        const label = SESSION_LABELS[timer.mode];
        document.title = timer.status === 'idle' ? 'Pomodoro' : `${formatClock(remaining)} · ${label} — Pomodoro`;

        const progress = getProgress(timer, now);
        const key =
          timer.status === 'idle' ? 'idle' : `${timer.status}:${Math.round(progress * 200)}`;
        if (key === lastProgress.current) return;
        lastProgress.current = key;
        try {
          if (timer.status === 'idle') bridge().window.setProgress(null);
          else bridge().window.setProgress(progress, timer.status === 'paused' ? 'paused' : 'normal');
        } catch {
          /* bridge unavailable */
        }
      }),
    [],
  );
}
