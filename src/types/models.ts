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

export type TaskStatus = 'completed' | 'inProgress' | 'incomplete' | 'pending';

export interface Task {
  id: string;
  title: string;
  done: boolean;
  /** Completed focus sessions attributed to this task. */
  pomodoros: number;
  /** Total focus time spent on this task, in milliseconds. */
  focusMs: number;
  /** Number of times a running focus session was paused on this task. */
  pauseCount: number;
  createdAt: number;
  completedAt: number | null;
}

export interface TaskLogEntry extends Task {
  /** Local date (YYYY-MM-DD) the task was originally created. */
  createdDay: string;
  /** Local date (YYYY-MM-DD) the task was archived by daily rollover. */
  archivedDay: string;
  status: 'completed' | 'incomplete';
}

export interface TasksDoc {
  /** Local date (YYYY-MM-DD) that `items` belongs to. */
  day: string;
  items: Task[];
  activeId: string | null;
  /** Unfinished tasks carried over from previous days. */
  incomplete: Task[];
  /** Archived task logs from previous days. */
  logs: TaskLogEntry[];
}

export interface PlayerDoc {
  currentId: string | null;
  position: number;
}
