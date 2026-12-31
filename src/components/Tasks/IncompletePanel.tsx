import { useState } from 'react';
import { CalendarPlus, Check, Clock, Pause, Pencil, Trash2, X } from 'lucide-react';
import type { Task } from '../../types/models';
import { useTasksStore } from '../../stores/tasksStore';
import { useUiStore, toast } from '../../stores/uiStore';
import { formatCreatedDate, formatFocusMinutes, formatSittingAge } from '../../utils/format';

function IncompleteRow({
  task,
  expanded,
  onToggleExpand,
}: {
  task: Task;
  expanded: boolean;
  onToggleExpand: () => void;
}) {
  const moveToToday = useTasksStore((s) => s.moveIncompleteToToday);
  const rename = useTasksStore((s) => s.renameIncomplete);
  const remove = useTasksStore((s) => s.removeIncomplete);

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(task.title);

  const commitEdit = () => {
    if (rename(task.id, draft)) {
      toast('Task updated', 'success');
    } else {
      setDraft(task.title);
    }
    setEditing(false);
  };

  return (
    <li
      className="rounded-xl border transition-colors"
      style={{
        borderColor: expanded ? 'var(--accent)' : 'var(--border)',
        background: expanded ? 'var(--surface-hover)' : 'transparent',
      }}
      data-testid="incomplete-item"
    >
      {editing ? (
        <form
          className="flex items-center gap-1.5 p-2.5"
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
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setDraft(task.title);
                setEditing(false);
              }
            }}
            className="min-w-0 flex-1 rounded-lg border bg-black/20 px-2 py-1 text-[12px]"
            style={{ borderColor: 'var(--border)', color: 'var(--fg)' }}
          />
          <button
            type="submit"
            className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-white"
            style={{ background: 'var(--accent)' }}
            aria-label="Save edit"
          >
            <Check size={12} />
          </button>
          <button
            type="button"
            onClick={() => {
              setDraft(task.title);
              setEditing(false);
            }}
            className="icon-btn h-6 w-6"
            aria-label="Cancel edit"
          >
            <X size={12} />
          </button>
        </form>
      ) : (
        <button
          type="button"
          onClick={onToggleExpand}
          className="w-full cursor-pointer p-2.5 text-left"
          aria-expanded={expanded}
        >
          <div className="truncate text-[12px] font-medium" style={{ color: 'var(--fg)' }} title={task.title}>
            {task.title}
          </div>
          <div
            className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10px]"
            style={{ color: 'var(--fg-soft)' }}
          >
            <span>Created {formatCreatedDate(task.createdAt)}</span>
            <span className="tabular font-medium" style={{ color: 'var(--accent)' }}>
              {formatSittingAge(task.createdAt)} incomplete
            </span>
            {task.focusMs > 0 && (
              <span className="tabular inline-flex items-center gap-0.5">
                <Clock size={10} />
                {formatFocusMinutes(task.focusMs)}
              </span>
            )}
            {task.pauseCount > 0 && (
              <span className="tabular inline-flex items-center gap-0.5">
                <Pause size={10} />
                {task.pauseCount} {task.pauseCount === 1 ? 'pause' : 'pauses'}
              </span>
            )}
          </div>
        </button>
      )}

      {expanded && !editing && (
        <div
          className="flex items-center gap-1.5 border-t px-2.5 py-2"
          style={{ borderColor: 'var(--border)' }}
        >
          <button
            type="button"
            onClick={() => {
              moveToToday(task.id);
              toast(`Moved “${task.title}” to today's tasks`, 'success');
            }}
            data-testid="incomplete-move-today"
            className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-[11px] font-medium text-white transition hover:brightness-105"
            style={{ background: 'var(--accent)' }}
          >
            <CalendarPlus size={12} />
            <span>Move to today</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setDraft(task.title);
              setEditing(true);
            }}
            data-testid="incomplete-edit"
            className="flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition hover:bg-white/10"
            style={{ borderColor: 'var(--border)', color: 'var(--fg)' }}
          >
            <Pencil size={11} />
            <span>Edit</span>
          </button>
          <button
            type="button"
            onClick={() => {
              remove(task.id);
              toast('Task deleted', 'info');
            }}
            data-testid="incomplete-delete"
            className="flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition hover:bg-white/10"
            style={{ borderColor: 'var(--border)', color: 'var(--danger)' }}
          >
            <Trash2 size={11} />
            <span>Delete</span>
          </button>
        </div>
      )}
    </li>
  );
}

export function IncompletePanel() {
  const incomplete = useTasksStore((s) => s.incomplete);
  const setPanel = useUiStore((s) => s.setPanel);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  return (
    <div
      className="modal-overlay fixed inset-0 z-40 flex flex-col justify-end bg-black/40"
      onClick={() => setPanel('none')}
    >
      <div
        className="glass-strong animate-fade-in flex max-h-full flex-col rounded-2xl p-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Incomplete tasks"
        data-testid="incomplete-panel"
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-[14px] font-semibold" style={{ color: 'var(--fg)' }}>
              Incomplete
            </h2>
            <p className="text-[11px]" style={{ color: 'var(--fg-soft)' }}>
              Unfinished tasks from previous days · click a task for options
            </p>
          </div>
          <button
            type="button"
            onClick={() => setPanel('none')}
            className="icon-btn h-7 w-7"
            aria-label="Close incomplete tasks"
          >
            <X size={15} />
          </button>
        </div>

        <div className="thin-scroll min-h-[120px] flex-1 overflow-y-auto pr-0.5">
          {incomplete.length === 0 ? (
            <p className="py-10 text-center text-[12px]" style={{ color: 'var(--fg-soft)' }}>
              No incomplete tasks from previous days.
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {incomplete.map((task) => (
                <IncompleteRow
                  key={task.id}
                  task={task}
                  expanded={selectedId === task.id}
                  onToggleExpand={() => setSelectedId((cur) => (cur === task.id ? null : task.id))}
                />
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
