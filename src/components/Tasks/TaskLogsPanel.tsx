import { useMemo, useState } from 'react';
import { Calendar, Clock, Pause, Target, X } from 'lucide-react';
import type { TaskStatus } from '../../types/models';
import { useTasksStore } from '../../stores/tasksStore';
import { useUiStore } from '../../stores/uiStore';
import {
  formatClockTime,
  formatDateKey,
  formatFocusMinutes,
  formatSittingAge,
  todayKey,
} from '../../utils/format';

type Filter = 'all' | TaskStatus;

interface LogViewItem {
  id: string;
  title: string;
  createdAt: number;
  createdDay: string;
  completedAt: number | null;
  focusMs: number;
  pauseCount: number;
  pomodoros: number;
  status: TaskStatus;
}

const STATUS_META: Record<TaskStatus, { label: string; color: string }> = {
  completed: { label: 'Completed', color: 'var(--ok)' },
  inProgress: { label: 'In progress', color: 'var(--accent)' },
  incomplete: { label: 'Incomplete', color: 'var(--danger)' },
  pending: { label: 'To do', color: 'var(--fg-muted)' },
};

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'completed', label: 'Completed' },
  { id: 'inProgress', label: 'In progress' },
  { id: 'incomplete', label: 'Incomplete' },
];

export function TaskLogsPanel() {
  const items = useTasksStore((s) => s.items);
  const activeId = useTasksStore((s) => s.activeId);
  const incomplete = useTasksStore((s) => s.incomplete);
  const logs = useTasksStore((s) => s.logs);
  const setPanel = useUiStore((s) => s.setPanel);

  const [filter, setFilter] = useState<Filter>('all');
  const [dateFilter, setDateFilter] = useState<string>('');

  const grouped = useMemo(() => {
    const byId = new Map<string, LogViewItem>();

    // Oldest precedence first: archived logs → incomplete → today's live items.
    for (const l of logs) {
      byId.set(l.id, {
        id: l.id,
        title: l.title,
        createdAt: l.createdAt,
        createdDay: l.createdDay,
        completedAt: l.completedAt,
        focusMs: l.focusMs,
        pauseCount: l.pauseCount,
        pomodoros: l.pomodoros,
        status: l.status,
      });
    }

    for (const t of incomplete) {
      byId.set(t.id, {
        id: t.id,
        title: t.title,
        createdAt: t.createdAt,
        createdDay: todayKey(new Date(t.createdAt)),
        completedAt: null,
        focusMs: t.focusMs,
        pauseCount: t.pauseCount,
        pomodoros: t.pomodoros,
        status: 'incomplete',
      });
    }

    for (const t of items) {
      let status: TaskStatus;
      if (t.done) status = 'completed';
      else if (t.id === activeId || t.focusMs > 0 || t.pauseCount > 0 || t.pomodoros > 0) status = 'inProgress';
      else status = 'pending';

      byId.set(t.id, {
        id: t.id,
        title: t.title,
        createdAt: t.createdAt,
        createdDay: todayKey(new Date(t.createdAt)),
        completedAt: t.completedAt,
        focusMs: t.focusMs,
        pauseCount: t.pauseCount,
        pomodoros: t.pomodoros,
        status,
      });
    }

    const all = [...byId.values()].filter(
      (item) => (filter === 'all' || item.status === filter) && (!dateFilter || item.createdDay === dateFilter),
    );
    all.sort((a, b) => b.createdAt - a.createdAt);

    const groups = new Map<string, LogViewItem[]>();
    for (const item of all) {
      const list = groups.get(item.createdDay) ?? [];
      list.push(item);
      groups.set(item.createdDay, list);
    }

    return [...groups.entries()].sort(([a], [b]) => (a < b ? 1 : -1));
  }, [items, activeId, incomplete, logs, filter, dateFilter]);

  const totalCount = grouped.reduce((sum, [, list]) => sum + list.length, 0);

  return (
    <div
      className="modal-overlay fixed inset-0 z-40 flex flex-col bg-black/40"
      onClick={() => setPanel('none')}
    >
      <div
        className="glass-strong animate-fade-in flex max-h-full flex-col rounded-2xl shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Task logs"
        data-testid="logs-panel"
      >
        <div
          className="flex shrink-0 items-center justify-between border-b px-4 py-3"
          style={{ borderColor: 'var(--border)' }}
        >
          <div>
            <h2 className="text-[14px] font-semibold" style={{ color: 'var(--fg)' }}>
              Task Logs
            </h2>
            <p className="text-[11px]" style={{ color: 'var(--fg-soft)' }}>
              All tasks grouped by date created · {totalCount} {totalCount === 1 ? 'task' : 'tasks'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setPanel('none')}
            className="icon-btn h-7 w-7"
            aria-label="Close task logs"
          >
            <X size={15} />
          </button>
        </div>

        {/* Filter pills + date picker */}
        <div className="flex shrink-0 flex-col gap-2 px-4 pt-3 pb-2">
          <div className="flex flex-wrap gap-1">
            {FILTERS.map((f) => {
              const active = filter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFilter(f.id)}
                  className="flex-1 cursor-pointer whitespace-nowrap rounded-full px-2 py-1 text-[11px] font-medium transition"
                  style={{
                    background: active ? 'var(--accent)' : 'var(--surface-hover)',
                    color: active ? '#fff' : 'var(--fg-muted)',
                  }}
                >
                  {f.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5">
            <label
              className="flex flex-1 items-center gap-2 rounded-lg border px-2.5 py-1 text-[11px]"
              style={{ borderColor: 'var(--border)', background: 'rgba(0,0,0,0.12)', color: 'var(--fg-muted)' }}
            >
              <Calendar size={12} className="shrink-0" />
              <input
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                aria-label="Filter logs by date"
                data-testid="logs-date-filter"
                className="min-w-0 flex-1 bg-transparent text-[11px] outline-none"
                style={{ color: 'var(--fg)' }}
              />
            </label>
            {dateFilter && (
              <button
                type="button"
                onClick={() => setDateFilter('')}
                className="cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] transition hover:bg-white/10"
                style={{ borderColor: 'var(--border)', color: 'var(--fg-muted)' }}
              >
                All dates
              </button>
            )}
          </div>
        </div>

        <div className="thin-scroll min-h-[160px] flex-1 overflow-y-auto px-4 pb-4">
          {grouped.length === 0 ? (
            <p className="py-10 text-center text-[12px]" style={{ color: 'var(--fg-soft)' }}>
              {dateFilter
                ? `No tasks logged for ${formatDateKey(dateFilter)}.`
                : 'No tasks match this filter yet.'}
            </p>
          ) : (
            <div className="flex flex-col gap-4 pt-1">
              {grouped.map(([dateKey, entries]) => (
                <section key={dateKey}>
                  <h3
                    className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.07em]"
                    style={{ color: 'var(--fg-muted)' }}
                  >
                    {formatDateKey(dateKey)}
                  </h3>
                  <ul className="flex flex-col gap-1.5">
                    {entries.map((entry) => {
                      const meta = STATUS_META[entry.status];
                      return (
                        <li
                          key={entry.id}
                          className="rounded-xl border px-3 py-2"
                          style={{ borderColor: 'var(--border)', background: 'rgba(0,0,0,0.12)' }}
                          data-testid="log-entry"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="min-w-0 break-words text-[12px] font-medium" style={{ color: 'var(--fg)' }}>
                              {entry.title}
                            </span>
                            <span
                              className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium"
                              style={{ background: 'var(--surface-hover)', color: meta.color }}
                            >
                              {meta.label}
                            </span>
                          </div>

                          <div
                            className="tabular mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px]"
                            style={{ color: 'var(--fg-soft)' }}
                          >
                            <span className="inline-flex items-center gap-1">
                              <Clock size={10} />
                              {formatFocusMinutes(entry.focusMs)}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Pause size={10} />
                              {entry.pauseCount} {entry.pauseCount === 1 ? 'pause' : 'pauses'}
                            </span>
                            {entry.pomodoros > 0 && (
                              <span className="inline-flex items-center gap-1">
                                <Target size={10} />
                                {entry.pomodoros} {entry.pomodoros === 1 ? 'session' : 'sessions'}
                              </span>
                            )}
                            {entry.completedAt && (
                              <span>Done {formatClockTime(entry.completedAt)}</span>
                            )}
                            {entry.status === 'incomplete' && (
                              <span style={{ color: 'var(--danger)' }}>
                                {formatSittingAge(entry.createdAt)} incomplete
                              </span>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
