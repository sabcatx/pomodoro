import { beforeEach, describe, expect, it } from 'vitest';
import { moveItem, useTasksStore } from '../../src/stores/tasksStore';

describe('tasksStore', () => {
  beforeEach(() => {
    useTasksStore.setState({ items: [], activeId: null });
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
    expect(useTasksStore.getState().items[0].pomodoros).toBe(1);

    // Completing active task clears activeId
    s.toggle(b.id);
    expect(useTasksStore.getState().activeId).toBeNull();
    expect(useTasksStore.getState().items[0].done).toBe(true);

    s.clearCompleted();
    expect(useTasksStore.getState().items).toHaveLength(1);

    s.remove(a.id);
    expect(useTasksStore.getState().items).toHaveLength(0);
  });

  it('moveItem leaves out-of-range inputs untouched', () => {
    expect(moveItem([1, 2, 3], -1, 2)).toEqual([1, 2, 3]);
    expect(moveItem([1, 2, 3], 0, 5)).toEqual([1, 2, 3]);
    expect(moveItem([1, 2, 3], 0, 2)).toEqual([2, 3, 1]);
  });
});
