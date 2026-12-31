import { useEffect, useState } from 'react';
import { bridge } from '../services/bridge';
import { flushAll, loadAll, save, setPersistenceErrorHandler } from '../services/persistence';
import { createTimer, freezeForShutdown } from '../services/timerEngine';
import { useSettingsStore, getSettings } from '../stores/settingsStore';
import { useTimerStore } from '../stores/timerStore';
import { useTasksStore } from '../stores/tasksStore';
import { useStatsStore } from '../stores/statsStore';
import { useMusicStore } from '../stores/musicStore';
import { useBackgroundStore } from '../stores/backgroundStore';
import { toast } from '../stores/uiStore';
import { sanitizePlayer, sanitizeTimer } from '../utils/sanitize';

export type BootState = 'loading' | 'ready' | 'error';

/** Persist the final state of everything. Used on shutdown. */
async function persistForShutdown(): Promise<void> {
  useTimerStore.getState().flushFocusTime();
  const { timer } = useTimerStore.getState();
  const t = useTasksStore.getState();
  save('tasks', { day: t.day, items: t.items, activeId: t.activeId, incomplete: t.incomplete, logs: t.logs }, 0);
  save('timer', freezeForShutdown(timer, Date.now()), 0);
  save('player', useMusicStore.getState().snapshot(), 0);
  save('settings', getSettings(), 0);
  await flushAll();
}

/**
 * Loads persisted data, hydrates every store, then wires write-behind persistence,
 * native window sync and the graceful-shutdown handshake.
 */
export function useBootstrap(): { state: BootState; error: string | null } {
  const [state, setState] = useState<BootState>('loading');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let disposed = false;
    const cleanups: (() => void)[] = [];

    (async () => {
      setPersistenceErrorHandler((msg) => toast(msg, 'error'));
      const api = bridge();
      const data = await loadAll();

      // 1. Hydrate (sanitised) state.
      useSettingsStore.getState().hydrate(data.settings);
      const settings = getSettings();
      useTimerStore.getState().hydrate(sanitizeTimer(data.timer, createTimer(settings)));
      useTimerStore.getState().applySettings();
      useTasksStore.getState().hydrate(data.tasks);
      useStatsStore.getState().hydrate(data.stats);

      // Native window is the source of truth for always-on-top.
      const win = await api.window.getState();
      useSettingsStore.getState().syncAlwaysOnTop(win.alwaysOnTop);

      await Promise.all([useBackgroundStore.getState().load(), useMusicStore.getState().load()]);
      useMusicStore.getState().restore(sanitizePlayer(data.player));
      if (disposed) return;

      // 2. Write-behind persistence (only after hydration, so defaults never overwrite data).
      cleanups.push(
        useSettingsStore.subscribe((s, p) => {
          if (s.settings !== p.settings) {
            save('settings', s.settings);
            if (s.settings.durations !== p.settings.durations || s.settings.longBreakInterval !== p.settings.longBreakInterval) {
              useTimerStore.getState().applySettings();
            }
          }
        }),
        useTimerStore.subscribe((s, p) => {
          if (s.timer !== p.timer) save('timer', s.timer, 150);
        }),
        useTasksStore.subscribe((s, p) => {
          if (
            s.day !== p.day ||
            s.items !== p.items ||
            s.activeId !== p.activeId ||
            s.incomplete !== p.incomplete ||
            s.logs !== p.logs
          ) {
            save('tasks', { day: s.day, items: s.items, activeId: s.activeId, incomplete: s.incomplete, logs: s.logs });
          }
        }),
        useStatsStore.subscribe((s, p) => {
          if (s.stats !== p.stats) save('stats', s.stats);
        }),
        useMusicStore.subscribe((s, p) => {
          if (s.currentId !== p.currentId) save('player', s.snapshot(), 300);
          else if (s.playing !== p.playing || Math.abs(s.position - p.position) > 0 && !s.playing) {
            save('player', s.snapshot(), 1000);
          }
        }),
      );
      // While music plays, checkpoint the position every few seconds.
      const checkpoint = window.setInterval(() => {
        if (useMusicStore.getState().playing) save('player', useMusicStore.getState().snapshot(), 0);
      }, 5000);
      cleanups.push(() => window.clearInterval(checkpoint));

      // 3. Native window ↔ settings.
      cleanups.push(api.window.onStateChanged((w) => useSettingsStore.getState().syncAlwaysOnTop(w.alwaysOnTop)));

      // 4. Graceful shutdown: main waits for this before quitting.
      cleanups.push(api.app.onBeforeClose(persistForShutdown));

      setState('ready');
    })().catch((err) => {
      console.error('[bootstrap]', err);
      setError((err as Error).message ?? String(err));
      setState('error');
    });

    return () => {
      disposed = true;
      cleanups.forEach((c) => c());
    };
  }, []);

  return { state, error };
}
