import type { SessionMode } from '../types/settings';
import { SESSION_LABELS } from '../types/settings';
import type { CompletionResult } from './timerEngine';
import { getSettings } from '../stores/settingsStore';
import { useStatsStore } from '../stores/statsStore';
import { useTasksStore } from '../stores/tasksStore';
import { useMusicStore } from '../stores/musicStore';
import { bridge } from './bridge';
import { playTone } from './sounds';

/**
 * Side effects of the Pomodoro cycle, kept out of the pure timer engine and out of
 * the UI: statistics, task attribution, notifications, sounds and music automation.
 */

export function onSessionStart(mode: SessionMode): void {
  const { music } = getSettings();
  const player = useMusicStore.getState();
  if (mode === 'focus' && music.playOnFocus) player.playIfIdle();
  if (mode !== 'focus' && music.pauseOnBreak) player.pause();
}

function completionMessage(result: CompletionResult): { title: string; body: string } {
  const s = getSettings();
  const nextMins = s.durations[result.next];
  const nextLabel = SESSION_LABELS[result.next].toLowerCase();
  const startHint = result.autoStarted ? 'started' : 'is ready when you are';
  if (result.finished === 'focus') {
    const task = useTasksStore.getState();
    const active = task.items.find((t) => t.id === task.activeId);
    return {
      title: 'Focus session complete',
      body: `${active ? `Nice work on “${active.title}”. ` : ''}A ${nextMins}-minute ${nextLabel} ${startHint}.`,
    };
  }
  return {
    title: `${SESSION_LABELS[result.finished]} over`,
    body: `Your ${nextMins}-minute focus session ${startHint}.`,
  };
}

export function onSessionComplete(result: CompletionResult, finishedDurationMs: number): void {
  const settings = getSettings();
  if (result.finished === 'focus') {
    useStatsStore.getState().recordFocus(finishedDurationMs);
    useTasksStore.getState().creditActive();
  }

  if (settings.notifications) {
    const { title, body } = completionMessage(result);
    try {
      bridge().notify(title, body);
    } catch (err) {
      console.warn('[notify] failed', err);
    }
  }
  if (settings.sound.enabled) playTone(settings.sound.tone, settings.sound.volume);
  if (result.autoStarted) onSessionStart(result.next);
}
