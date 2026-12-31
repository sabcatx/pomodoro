import { Pause, Play, RotateCcw, SkipForward, Target } from 'lucide-react';
import { SESSION_LABELS, type SessionMode } from '../../types/settings';
import { useTimerStore } from '../../stores/timerStore';
import { useSettingsStore } from '../../stores/settingsStore';
import { useStatsStore } from '../../stores/statsStore';
import { useTasksStore } from '../../stores/tasksStore';
import { getProgress, getRemaining } from '../../services/timerEngine';
import { formatClock, formatDuration } from '../../utils/format';

const MODES: SessionMode[] = ['focus', 'shortBreak', 'longBreak'];
const RING_SIZE = 228;
const STROKE = 6;
const RADIUS = (RING_SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export function TimerDisplay() {
  const timer = useTimerStore((s) => s.timer);
  const now = useTimerStore((s) => s.now);
  const toggle = useTimerStore((s) => s.toggle);
  const reset = useTimerStore((s) => s.reset);
  const skip = useTimerStore((s) => s.skip);
  const switchMode = useTimerStore((s) => s.switchMode);

  const longBreakInterval = useSettingsStore((s) => s.settings.longBreakInterval);
  const stats = useStatsStore((s) => s.stats);
  const activeTask = useTasksStore((s) => s.items.find((t) => t.id === s.activeId) ?? null);

  const remaining = getRemaining(timer, now);
  const progress = getProgress(timer, now);
  const dashOffset = CIRCUMFERENCE * (1 - progress);
  const running = timer.status === 'running';
  const paused = timer.status === 'paused';

  const cyclePos = timer.focusCount % Math.max(1, longBreakInterval);

  return (
    <section className="flex flex-col items-center gap-3 px-4 pt-1 pb-2" aria-label="Pomodoro timer">
      {/* Mode selector */}
      <div
        className="glass flex items-center gap-1 rounded-full p-1"
        role="tablist"
        aria-label="Session mode"
      >
        {MODES.map((m) => {
          const active = timer.mode === m;
          return (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={active}
              data-testid={`mode-${m}`}
              onClick={() => switchMode(m)}
              className="cursor-pointer rounded-full px-3 py-1 text-[11px] font-medium transition-all duration-150"
              style={{
                background: active ? 'var(--accent)' : 'transparent',
                color: active ? '#fff' : 'var(--fg-muted)',
              }}
            >
              {SESSION_LABELS[m]}
            </button>
          );
        })}
      </div>

      {/* Countdown ring — scales smoothly across phones, tablets, landscape & desktop */}
      <div
        className="relative flex items-center justify-center"
        style={{
          width: 'clamp(164px, 31dvh, 228px)',
          height: 'clamp(164px, 31dvh, 228px)',
        }}
      >
        <svg
          viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`}
          className="h-full w-full -rotate-90 drop-shadow-[0_4px_24px_rgba(0,0,0,0.28)]"
          aria-hidden="true"
        >
          <circle
            cx={RING_SIZE / 2}
            cy={RING_SIZE / 2}
            r={RADIUS}
            fill="none"
            stroke="var(--ring-track)"
            strokeWidth={STROKE}
          />
          <circle
            cx={RING_SIZE / 2}
            cy={RING_SIZE / 2}
            r={RADIUS}
            fill="none"
            stroke="var(--accent)"
            strokeWidth={STROKE}
            strokeLinecap="round"
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={dashOffset}
            style={{ transition: running ? 'stroke-dashoffset 250ms linear' : 'stroke-dashoffset 220ms ease' }}
          />
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center gap-1">
          <span
            className="text-[11px] font-medium uppercase tracking-[0.14em]"
            style={{ color: 'var(--fg-muted)' }}
            data-testid="timer-mode-label"
          >
            {paused ? `${SESSION_LABELS[timer.mode]} · Paused` : SESSION_LABELS[timer.mode]}
          </span>
          <span
            className="tabular font-light leading-none tracking-tight drop-shadow-[0_2px_12px_rgba(0,0,0,0.28)]"
            style={{ color: 'var(--fg)', fontSize: 'clamp(34px, 7.2dvh, 52px)' }}
            data-testid="timer-clock"
          >
            {formatClock(remaining)}
          </span>

          {/* Focus cycle progress dots */}
          <div className="mt-2 flex items-center gap-1.5" title={`${cyclePos} of ${longBreakInterval} before long break`}>
            {Array.from({ length: Math.min(longBreakInterval, 12) }).map((_, i) => (
              <span
                key={i}
                className="h-1.5 w-1.5 rounded-full transition-all duration-200"
                style={{
                  background: i < cyclePos ? 'var(--accent)' : 'var(--ring-track)',
                  transform: i < cyclePos ? 'scale(1.15)' : 'scale(1)',
                }}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Primary controls */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          className="icon-btn glass h-9 w-9"
          onClick={reset}
          aria-label="Reset timer"
          title="Reset (R)"
          data-testid="timer-reset"
        >
          <RotateCcw size={15} />
        </button>

        <button
          type="button"
          onClick={toggle}
          aria-label={running ? 'Pause timer' : paused ? 'Resume timer' : 'Start timer'}
          data-testid="timer-toggle"
          className="flex h-12 min-w-[116px] cursor-pointer items-center justify-center gap-2 rounded-full px-6 text-[13px] font-semibold text-white shadow-lg transition-transform duration-120 hover:brightness-105 active:scale-95"
          style={{ background: 'var(--accent)' }}
        >
          {running ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" />}
          <span>{running ? 'Pause' : paused ? 'Resume' : 'Start'}</span>
        </button>

        <button
          type="button"
          className="icon-btn glass h-9 w-9"
          onClick={skip}
          aria-label="Skip to next session"
          title="Skip to next session"
          data-testid="timer-skip"
        >
          <SkipForward size={15} />
        </button>
      </div>

      {/* Active task & today's summary */}
      <div className="flex min-h-[20px] max-w-full flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px]">
        {activeTask && (
          <span
            className="glass flex max-w-[260px] items-center gap-1.5 rounded-full px-2.5 py-0.5"
            style={{ color: 'var(--fg)' }}
            title={activeTask.title}
          >
            <Target size={11} style={{ color: 'var(--accent)' }} className="shrink-0" />
            <span className="truncate">{activeTask.title}</span>
          </span>
        )}
        <span className="tabular" style={{ color: 'var(--fg-soft)' }} data-testid="stats-today">
          Today: {stats.todayFocusSessions} {stats.todayFocusSessions === 1 ? 'session' : 'sessions'}
          {stats.todayFocusMs > 0 ? ` · ${formatDuration(stats.todayFocusMs)}` : ''}
        </span>
      </div>
    </section>
  );
}
