/** mm:ss (or h:mm:ss for long sessions). */
export function formatClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const ss = String(s).padStart(2, '0');
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${ss}`;
  return `${String(m).padStart(2, '0')}:${ss}`;
}

/** Media time, e.g. 3:07. */
export function formatTrackTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const s = Math.floor(seconds);
  const m = Math.floor(s / 60);
  const h = Math.floor(m / 60);
  if (h > 0) return `${h}:${String(m % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}

/** Human readable duration, e.g. "2h 15m". */
export function formatDuration(ms: number): string {
  const mins = Math.round(ms / 60000);
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
}

export function todayKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Friendly local date label from YYYY-MM-DD, e.g. "Dec 31, 2026". */
export function formatDateKey(key: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!match) return key;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  const today = todayKey();
  const formatted = date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  if (key === today) return `Today · ${formatted}`;
  const y = new Date();
  y.setDate(y.getDate() - 1);
  if (key === todayKey(y)) return `Yesterday · ${formatted}`;
  return formatted;
}

/** Friendly creation date from a timestamp, e.g. "Dec 31, 2026". */
export function formatCreatedDate(ts: number): string {
  return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

/** Friendly time of day from a timestamp, e.g. "2:15 PM". */
export function formatClockTime(ts: number): string {
  return new Date(ts).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

/** Focus minutes spent on a task, e.g. "0 min", "< 1 min", "42 min", "1h 15m". */
export function formatFocusMinutes(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '0 min';
  if (ms < 60_000) return '< 1 min';
  const totalMins = Math.round(ms / 60_000);
  if (totalMins < 60) return `${totalMins} min`;
  const h = Math.floor(totalMins / 60);
  const m = totalMins % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
}

/** How long an unfinished task has been sitting as incomplete, in days/hours. */
export function formatSittingAge(createdAt: number, now = Date.now()): string {
  const diffMs = Math.max(0, now - createdAt);
  const totalHours = Math.floor(diffMs / 3_600_000);
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;
  if (days >= 1) {
    const dayLabel = days === 1 ? '1 day' : `${days} days`;
    return hours > 0 ? `${dayLabel} ${hours}h` : dayLabel;
  }
  if (totalHours >= 1) return totalHours === 1 ? '1 hour' : `${totalHours} hours`;
  const mins = Math.max(1, Math.floor(diffMs / 60_000));
  return mins === 1 ? '1 min' : `${mins} mins`;
}

export function newId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
