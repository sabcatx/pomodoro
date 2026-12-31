import { beforeEach, describe, expect, it } from 'vitest';
import { moveItem, useTasksStore } from '../../src/stores/tasksStore';
import { todayKey } from '../../src/utils/format';

describe('tasksStore', () => {
  beforeEach(() => {
    useTasksStore.setState({ day: todayKey(), items: [], activeId: null, incomplete: [], logs: [] });
  });

  it('adds, renames, toggles, deletes and reorders tasks', () => {
    const s = useTasksStore.getState();
    const a = s.add('First')!;
    const b = s.add('Second')!;
    expect(useTasksStore.getState().items.map((i) => i.title)).toEqual(['First', 'Second']);

    s.rename(a.id, 'First edited');
    expect(useTasksStore.getState().items[0].title).toBe('First edited');

    s.move(b.id, a.id);
    expect(useTasksStore.getState().items.map((i) => i.id)).toEqual([b.id, a.id]);

    s.setActive(b.id);
    expect(useTasksStore.getState().activeId).toBe(b.id);
    s.creditActive();
    s.addFocusTime(125_000);
    s.recordPause();
    expect(useTasksStore.getState().items[0].pomodoros).toBe(1);
    expect(useTasksStore.getState().items[0].focusMs).toBe(125_000);
    expect(useTasksStore.getState().items[0].pauseCount).toBe(1);

    // Completing active task clears activeId
    s.toggle(b.id);
    expect(useTasksStore.getState().activeId).toBeNull();
    expect(useTasksStore.getState().items[0].done).toBe(true);

    // Archiving completed tasks preserves them in logs
    s.clearCompleted();
    expect(useTasksStore.getState().items).toHaveLength(1);
    expect(useTasksStore.getState().logs).toHaveLength(1);
    expect(useTasksStore.getState().logs[0].status).toBe('completed');
    expect(useTasksStore.getState().logs[0].focusMs).toBe(125_000);
    expect(useTasksStore.getState().logs[0].pauseCount).toBe(1);

    s.remove(a.id);
    expect(useTasksStore.getState().items).toHaveLength(0);
  });

  it('rolls over tasks on a new day, archiving logs and populating incomplete', () => {
    const yesterday = new Date(2026, 11, 30);
    const today = new Date(2026, 11, 31);
    useTasksStore.setState({ day: todayKey(yesterday), items: [], activeId: null, incomplete: [], logs: [] });

    const s = useTasksStore.getState();
    const doneTask = {
      id: 'done-1',
      title: 'Finished yesterday',
      done: true,
      pomodoros: 2,
      focusMs: 50 * 60_000,
      pauseCount: 3,
      createdAt: yesterday.getTime(),
      completedAt: yesterday.getTime() + 50 * 60_000,
    };
    const openTask = {
      id: 'open-1',
      title: 'Unfinished yesterday',
      done: false,
      pomodoros: 1,
      focusMs: 25 * 60_000,
      pauseCount: 1,
      createdAt: yesterday.getTime(),
      completedAt: null,
    };
    useTasksStore.setState({ items: [doneTask, openTask], activeId: openTask.id });

    s.rollDay(today);

    const state = useTasksStore.getState();
    expect(state.day).toBe(todayKey(today));
    expect(state.items).toHaveLength(0);
    expect(state.activeId).toBeNull();
    expect(state.logs).toHaveLength(2);
    expect(state.incomplete).toHaveLength(1);
    expect(state.incomplete[0].id).toBe('open-1');
    expect(state.incomplete[0].focusMs).toBe(25 * 60_000);

    // Move incomplete back to today, rename, or remove
    s.renameIncomplete('open-1', 'Unfinished renamed');
    expect(useTasksStore.getState().incomplete[0].title).toBe('Unfinished renamed');
    s.moveIncompleteToToday('open-1');
    expect(useTasksStore.getState().incomplete).toHaveLength(0);
    expect(useTasksStore.getState().items).toHaveLength(1);
    expect(useTasksStore.getState().items[0].title).toBe('Unfinished renamed');
  });

  it('moveItem leaves out-of-range inputs untouched', () => {
    expect(moveItem([1, 2, 3], -1, 2)).toEqual([1, 2, 3]);
    expect(moveItem([1, 2, 3], 0, 5)).toEqual([1, 2, 3]);
    expect(moveItem([1, 2, 3], 0, 2)).toEqual([2, 3, 1]);
  });
});
