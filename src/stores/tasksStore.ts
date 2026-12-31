import { create } from 'zustand';
import type { Task, TasksDoc } from '../types/models';
import { MAX_TASK_LENGTH, sanitizeTasks } from '../utils/sanitize';
import { newId } from '../utils/format';

interface TasksState extends TasksDoc {
  hydrate: (raw: unknown) => void;
  add: (title: string) => Task | null;
  rename: (id: string, title: string) => boolean;
  toggle: (id: string) => void;
  remove: (id: string) => void;
  move: (activeId: string, overId: string) => void;
  setActive: (id: string | null) => void;
  /** Attribute a completed focus session to the active task. */
  creditActive: () => void;
  clearCompleted: () => void;
}

const clean = (title: string) => title.replace(/\s+/g, ' ').trim().slice(0, MAX_TASK_LENGTH);

export function moveItem<T>(list: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return list;
  const next = list.slice();
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

export const useTasksStore = create<TasksState>((set, get) => ({
  items: [],
  activeId: null,
  hydrate: (raw) => set(sanitizeTasks(raw)),
  add: (title) => {
    const t = clean(title);
    if (!t) return null;
    const task: Task = { id: newId(), title: t, done: false, pomodoros: 0, createdAt: Date.now(), completedAt: null };
    // New tasks go after the last open task, keeping completed ones at the bottom.
    const items = get().items;
    const firstDone = items.findIndex((i) => i.done);
    const next = firstDone === -1 ? [...items, task] : [...items.slice(0, firstDone), task, ...items.slice(firstDone)];
    set({ items: next });
    return task;
  },
  rename: (id, title) => {
    const t = clean(title);
    if (!t) return false;
    set({ items: get().items.map((i) => (i.id === id ? { ...i, title: t } : i)) });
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
  clearCompleted: () => set({ items: get().items.filter((i) => !i.done) }),
}));
