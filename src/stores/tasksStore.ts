import { create } from 'zustand';
import type { Task, TaskLogEntry, TasksDoc } from '../types/models';
import { MAX_TASK_LENGTH, sanitizeTasks } from '../utils/sanitize';
import { newId, todayKey } from '../utils/format';

interface TasksState extends TasksDoc {
  hydrate: (raw: unknown) => void;
  /** Rollover today's tasks to logs and move unfinished ones to `incomplete` when the day changes. */
  rollDay: (now?: Date) => void;
  add: (title: string) => Task | null;
  rename: (id: string, title: string) => boolean;
  toggle: (id: string) => void;
  remove: (id: string) => void;
  move: (activeId: string, overId: string) => void;
  setActive: (id: string | null) => void;
  /** Attribute a completed focus session to the active task. */
  creditActive: () => void;
  /** Add elapsed focus milliseconds to the active task. */
  addFocusTime: (ms: number) => void;
  /** Increment pause count on the active task. */
  recordPause: () => void;
  /** Archive completed tasks from today's list into logs and clear them from `items`. */
  clearCompleted: () => void;
  /** Move an incomplete task back onto today's list, preserving its history and createdAt. */
  moveIncompleteToToday: (id: string) => void;
  renameIncomplete: (id: string, title: string) => boolean;
  removeIncomplete: (id: string) => void;
}

const clean = (title: string) => title.replace(/\s+/g, ' ').trim().slice(0, MAX_TASK_LENGTH);

function toLogEntry(task: Task, archivedDay: string): TaskLogEntry {
  return {
    ...task,
    createdDay: todayKey(new Date(task.createdAt)),
    archivedDay,
    status: task.done ? 'completed' : 'incomplete',
  };
}

function upsertLogs(existing: TaskLogEntry[], additions: TaskLogEntry[]): TaskLogEntry[] {
  if (!additions.length) return existing;
  const byId = new Map(existing.map((e) => [e.id, e]));
  for (const entry of additions) byId.set(entry.id, entry);
  return [...byId.values()].sort((a, b) => b.createdAt - a.createdAt);
}

export function moveItem<T>(list: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return list;
  const next = list.slice();
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

export const useTasksStore = create<TasksState>((set, get) => ({
  day: todayKey(),
  items: [],
  activeId: null,
  incomplete: [],
  logs: [],

  hydrate: (raw) => {
    set(sanitizeTasks(raw));
    // Immediately rollover if the app was reopened on a new day.
    get().rollDay();
  },

  rollDay: (now = new Date()) => {
    const today = todayKey(now);
    const { day, items, incomplete, logs } = get();
    if (day === today) return;

    const archivedEntries = items.map((t) => toLogEntry(t, day));
    const newlyIncomplete = items
      .filter((t) => !t.done)
      .map((t) => ({ ...t, done: false, completedAt: null }));

    // Deduplicate incomplete tasks by id, keeping newest state at the top.
    const incompleteById = new Map(incomplete.map((t) => [t.id, t]));
    for (const t of newlyIncomplete) incompleteById.set(t.id, t);

    set({
      day: today,
      items: [],
      activeId: null,
      incomplete: [...incompleteById.values()].sort((a, b) => b.createdAt - a.createdAt),
      logs: upsertLogs(logs, archivedEntries),
    });
  },

  add: (title) => {
    get().rollDay();
    const t = clean(title);
    if (!t) return null;
    const task: Task = {
      id: newId(),
      title: t,
      done: false,
      pomodoros: 0,
      focusMs: 0,
      pauseCount: 0,
      createdAt: Date.now(),
      completedAt: null,
    };
    const items = get().items;
    const firstDone = items.findIndex((i) => i.done);
    const next = firstDone === -1 ? [...items, task] : [...items.slice(0, firstDone), task, ...items.slice(firstDone)];
    set({ items: next });
    return task;
  },

  rename: (id, title) => {
    const t = clean(title);
    if (!t) return false;
    set({
      items: get().items.map((i) => (i.id === id ? { ...i, title: t } : i)),
      logs: get().logs.map((l) => (l.id === id ? { ...l, title: t } : l)),
    });
    return true;
  },

  toggle: (id) => {
    const { items, activeId } = get();
    const next = items.map((i) =>
      i.id === id ? { ...i, done: !i.done, completedAt: i.done ? null : Date.now() } : i,
    );
    const nowDone = next.find((i) => i.id === id)?.done;
    set({ items: next, activeId: nowDone && activeId === id ? null : activeId });
  },

  remove: (id) => {
    const { items, activeId } = get();
    set({ items: items.filter((i) => i.id !== id), activeId: activeId === id ? null : activeId });
  },

  move: (activeId, overId) => {
    const items = get().items;
    const from = items.findIndex((i) => i.id === activeId);
    const to = items.findIndex((i) => i.id === overId);
    set({ items: moveItem(items, from, to) });
  },

  setActive: (id) => {
    if (id === null) return set({ activeId: null });
    const task = get().items.find((i) => i.id === id);
    if (task && !task.done) set({ activeId: get().activeId === id ? null : id });
  },

  creditActive: () => {
    const { activeId, items } = get();
    if (!activeId) return;
    set({ items: items.map((i) => (i.id === activeId ? { ...i, pomodoros: i.pomodoros + 1 } : i)) });
  },

  addFocusTime: (ms) => {
    const delta = Math.round(ms);
    if (delta <= 0) return;
    const { activeId, items } = get();
    if (!activeId) return;
    set({ items: items.map((i) => (i.id === activeId ? { ...i, focusMs: i.focusMs + delta } : i)) });
  },

  recordPause: () => {
    const { activeId, items } = get();
    if (!activeId) return;
    set({ items: items.map((i) => (i.id === activeId ? { ...i, pauseCount: i.pauseCount + 1 } : i)) });
  },

  clearCompleted: () => {
    const { items, logs, day } = get();
    const completed = items.filter((i) => i.done).map((t) => toLogEntry(t, day));
    set({
      items: items.filter((i) => !i.done),
      logs: upsertLogs(logs, completed),
    });
  },

  moveIncompleteToToday: (id) => {
    get().rollDay();
    const { incomplete, items } = get();
    const task = incomplete.find((t) => t.id === id);
    if (!task) return;
    const firstDone = items.findIndex((i) => i.done);
    const revived: Task = { ...task, done: false, completedAt: null };
    const nextItems =
      firstDone === -1 ? [...items, revived] : [...items.slice(0, firstDone), revived, ...items.slice(firstDone)];
    set({
      incomplete: incomplete.filter((t) => t.id !== id),
      items: nextItems,
    });
  },

  renameIncomplete: (id, title) => {
    const t = clean(title);
    if (!t) return false;
    set({
      incomplete: get().incomplete.map((i) => (i.id === id ? { ...i, title: t } : i)),
      logs: get().logs.map((l) => (l.id === id ? { ...l, title: t } : l)),
    });
    return true;
  },

  removeIncomplete: (id) => {
    set({
      incomplete: get().incomplete.filter((i) => i.id !== id),
      logs: get().logs.filter((l) => l.id !== id),
    });
  },
}));
