import { useState, type FormEvent } from 'react';
import {
  DndContext,
  MouseSensor,
  TouchSensor,
  KeyboardSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  GripVertical,
  History,
  Pencil,
  Plus,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import type { Task } from '../../types/models';
import { useTasksStore } from '../../stores/tasksStore';
import { useUiStore } from '../../stores/uiStore';

function SortableTaskRow({ task, isActive }: { task: Task; isActive: boolean }) {
  const toggle = useTasksStore((s) => s.toggle);
  const rename = useTasksStore((s) => s.rename);
  const remove = useTasksStore((s) => s.remove);
  const setActive = useTasksStore((s) => s.setActive);

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(task.title);

  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: task.id });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.65 : 1,
    zIndex: isDragging ? 20 : undefined,
  };

  const commitEdit = () => {
    const ok = rename(task.id, draft);
    if (!ok) setDraft(task.title);
    setEditing(false);
  };

  return (
    <li
      ref={setNodeRef}
      style={{
        ...style,
        background: isActive ? 'var(--surface-hover)' : undefined,
      }}
      data-testid="task-item"
      className="group flex items-center gap-1.5 rounded-lg px-1.5 py-1.5 transition-colors hover:bg-white/8"
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        className="icon-btn touch-actions h-6 w-5 shrink-0 cursor-grab touch-none opacity-40 group-hover:opacity-90 active:cursor-grabbing"
        aria-label="Drag to reorder"
        title="Drag to reorder"
      >
        <GripVertical size={12} />
      </button>

      <button
        type="button"
        onClick={() => toggle(task.id)}
        aria-label={task.done ? 'Mark task incomplete' : 'Mark task complete'}
        data-testid="task-toggle"
        className="flex h-4 w-4 shrink-0 cursor-pointer items-center justify-center rounded-full border transition-colors"
        style={{
          borderColor: task.done ? 'var(--accent)' : 'var(--fg-soft)',
          background: task.done ? 'var(--accent)' : 'transparent',
          color: '#fff',
        }}
      >
        {task.done && <Check size={10} strokeWidth={3} />}
      </button>

      {editing ? (
        <form
          className="flex min-w-0 flex-1 items-center gap-1"
          onSubmit={(e) => {
            e.preventDefault();
            commitEdit();
          }}
        >
          <input
            type="text"
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commitEdit}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setDraft(task.title);
                setEditing(false);
              }
            }}
            className="min-w-0 flex-1 rounded bg-black/20 px-1.5 py-0.5 text-[12px]"
            style={{ color: 'var(--fg)' }}
          />
          <button type="button" onMouseDown={() => setEditing(false)} className="icon-btn h-5 w-5" aria-label="Cancel">
            <X size={11} />
          </button>
        </form>
      ) : (
        <button
          type="button"
          onDoubleClick={() => {
            setDraft(task.title);
            setEditing(true);
          }}
          onClick={() => !task.done && setActive(task.id)}
          className="min-w-0 flex-1 cursor-pointer truncate text-left text-[12px]"
          style={{
            color: task.done ? 'var(--fg-soft)' : 'var(--fg)',
            textDecoration: task.done ? 'line-through' : 'none',
          }}
          title={task.done ? task.title : 'Click to focus on this task · double-click to edit'}
        >
          {task.title}
        </button>
      )}

      {task.pomodoros > 0 && (
        <span
          className="tabular shrink-0 rounded-full px-1.5 text-[10px] font-medium"
          style={{ background: 'var(--surface-hover)', color: 'var(--fg-muted)' }}
          title={`${task.pomodoros} completed focus ${task.pomodoros === 1 ? 'session' : 'sessions'}`}
        >
          {task.pomodoros}
        </span>
      )}

      {!editing && (
        <div className="touch-actions flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
          {!task.done && (
            <button
              type="button"
              onClick={() => setActive(task.id)}
              className={`icon-btn touch-icon-btn h-6 w-6 ${isActive ? 'active !opacity-100' : ''}`}
              aria-pressed={isActive}
              aria-label={isActive ? 'Unlink task from timer' : 'Focus on this task'}
              title={isActive ? 'Unlink from timer' : 'Focus on this task'}
            >
              <Target size={12} />
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setDraft(task.title);
              setEditing(true);
            }}
            className="icon-btn touch-icon-btn h-6 w-6"
            aria-label="Edit task"
            title="Edit task"
          >
            <Pencil size={11} />
          </button>
          <button
            type="button"
            onClick={() => remove(task.id)}
            className="icon-btn touch-icon-btn h-6 w-6 hover:!text-[var(--danger)]"
            aria-label="Delete task"
            title="Delete task"
            data-testid="task-delete"
          >
            <Trash2 size={12} />
          </button>
        </div>
      )}
    </li>
  );
}

export function TaskList() {
  const items = useTasksStore((s) => s.items);
  const incomplete = useTasksStore((s) => s.incomplete);
  const activeId = useTasksStore((s) => s.activeId);
  const add = useTasksStore((s) => s.add);
  const move = useTasksStore((s) => s.move);
  const clearCompleted = useTasksStore((s) => s.clearCompleted);

  const collapsed = useUiStore((s) => s.tasksCollapsed);
  const setCollapsed = useUiStore((s) => s.setTasksCollapsed);
  const panel = useUiStore((s) => s.panel);
  const togglePanel = useUiStore((s) => s.togglePanel);

  const [input, setInput] = useState('');

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const doneCount = items.filter((i) => i.done).length;
  const remainingCount = items.length - doneCount;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (add(input)) setInput('');
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) move(String(active.id), String(over.id));
  };

  return (
    <section
      className="glass mx-3 mb-2 flex min-h-[120px] flex-1 flex-col rounded-2xl p-3"
      aria-label="Tasks"
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setCollapsed(!collapsed)}
          className="flex min-w-0 cursor-pointer items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.08em]"
          style={{ color: 'var(--fg-muted)' }}
          aria-expanded={!collapsed}
        >
          {collapsed ? <ChevronRight size={13} className="shrink-0" /> : <ChevronDown size={13} className="shrink-0" />}
          <span>Tasks</span>
          <span
            className="tabular ml-1 truncate font-normal"
            style={{ color: 'var(--fg-soft)' }}
            data-testid="task-counts"
          >
            {remainingCount} left · {doneCount} done
          </span>
        </button>

        {/* Side-by-side Incomplete & All Task Logs buttons */}
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => togglePanel('incomplete')}
            aria-pressed={panel === 'incomplete'}
            data-testid="incomplete-button"
            title="View incomplete tasks from previous days"
            className="flex cursor-pointer items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium transition hover:bg-white/10"
            style={{
              borderColor: panel === 'incomplete' ? 'var(--accent)' : 'var(--border)',
              background: panel === 'incomplete' ? 'var(--accent)' : 'transparent',
              color: panel === 'incomplete' ? '#fff' : 'var(--fg-muted)',
            }}
          >
            <Clock size={10} />
            <span>Incomplete</span>
            {incomplete.length > 0 && (
              <span
                className="tabular rounded-full px-1 text-[9px] font-semibold"
                style={{
                  background: panel === 'incomplete' ? 'rgba(255,255,255,0.22)' : 'var(--surface-hover)',
                  color: panel === 'incomplete' ? '#fff' : 'var(--fg)',
                }}
              >
                {incomplete.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => togglePanel('logs')}
            aria-pressed={panel === 'logs'}
            data-testid="logs-button"
            title="View all task logs"
            className="flex cursor-pointer items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium transition hover:bg-white/10"
            style={{
              borderColor: panel === 'logs' ? 'var(--accent)' : 'var(--border)',
              background: panel === 'logs' ? 'var(--accent)' : 'transparent',
              color: panel === 'logs' ? '#fff' : 'var(--fg-muted)',
            }}
          >
            <History size={10} />
            <span>Logs</span>
          </button>
        </div>
      </div>

      {!collapsed && (
        <>
          <form onSubmit={handleSubmit} className="mb-2 flex items-center gap-1.5">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Add a task…"
              maxLength={300}
              data-testid="task-input"
              className="min-w-0 flex-1 rounded-lg border bg-black/15 px-2.5 py-1.5 text-[12px] placeholder:opacity-50"
              style={{ borderColor: 'var(--border)', color: 'var(--fg)' }}
            />
            <button
              type="submit"
              disabled={!input.trim()}
              aria-label="Add task"
              data-testid="task-add"
              className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-white transition disabled:cursor-not-allowed disabled:opacity-40"
              style={{ background: 'var(--accent)' }}
            >
              <Plus size={14} />
            </button>
          </form>

          <div className="thin-scroll min-h-0 flex-1 overflow-y-auto pr-0.5">
            {items.length === 0 ? (
              <p className="py-4 text-center text-[12px]" style={{ color: 'var(--fg-soft)' }}>
                No tasks yet. Add what you want to focus on.
              </p>
            ) : (
              <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                <SortableContext items={items.map((i) => i.id)} strategy={verticalListSortingStrategy}>
                  <ul className="flex flex-col gap-0.5">
                    {items.map((task) => (
                      <SortableTaskRow key={task.id} task={task} isActive={task.id === activeId} />
                    ))}
                  </ul>
                </SortableContext>
              </DndContext>
            )}
          </div>

          {doneCount > 0 && (
            <div className="mt-1.5 flex justify-end border-t pt-1.5" style={{ borderColor: 'var(--border)' }}>
              <button
                type="button"
                onClick={clearCompleted}
                className="cursor-pointer text-[10px] transition hover:underline"
                style={{ color: 'var(--fg-soft)' }}
              >
                Archive completed ({doneCount})
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
