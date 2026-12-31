import type { SessionMode } from './settings';

export type TimerStatus = 'idle' | 'running' | 'paused';

export interface TimerState {
  mode: SessionMode;
  status: TimerStatus;
  /** Full length of the current session. */
  durationMs: number;
  /** Absolute wall-clock end time while running; null otherwise. */
  endsAt: number | null;
  /** Remaining time while idle/paused (ignored while running). */
  remainingMs: number;
  /** Focus sessions completed in the current long-break cycle. */
  focusCount: number;
}

export interface Stats {
  totalFocusSessions: number;
  totalFocusMs: number;
  /** Local date (YYYY-MM-DD) the `today*` counters belong to. */
  day: string;
  todayFocusSessions: number;
  todayFocusMs: number;
}

export interface Task {
  id: string;
  title: string;
  done: boolean;
  /** Completed focus sessions attributed to this task. */
  pomodoros: number;
  createdAt: number;
  completedAt: number | null;
}

export interface TasksDoc {
  items: Task[];
  activeId: string | null;
}

export interface PlayerDoc {
  currentId: string | null;
  position: number;
}
