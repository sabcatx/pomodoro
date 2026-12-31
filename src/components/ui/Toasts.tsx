import { X } from 'lucide-react';
import { useUiStore } from '../../stores/uiStore';

export function Toasts() {
  const toasts = useUiStore((s) => s.toasts);
  const dismiss = useUiStore((s) => s.dismissToast);
  if (!toasts.length) return null;

  return (
    <div
      className="pointer-events-none fixed inset-x-3 bottom-16 z-50 flex flex-col items-center gap-2"
      role="status"
      aria-live="polite"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className="glass-strong animate-fade-in pointer-events-auto flex max-w-full items-center gap-2 rounded-xl px-3 py-2 text-xs shadow-lg"
          style={{
            borderColor:
              t.kind === 'error' ? 'var(--danger)' : t.kind === 'success' ? 'var(--ok)' : 'var(--border)',
          }}
        >
          <span className="min-w-0 break-words" style={{ color: 'var(--fg)' }}>
            {t.message}
          </span>
          <button
            type="button"
            onClick={() => dismiss(t.id)}
            className="icon-btn h-5 w-5 shrink-0"
            aria-label="Dismiss notification"
          >
            <X size={12} />
          </button>
        </div>
      ))}
    </div>
  );
}
