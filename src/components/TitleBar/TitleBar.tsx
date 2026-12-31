import { Pin, PinOff, Settings, X } from 'lucide-react';
import { useSettingsStore } from '../../stores/settingsStore';
import { useUiStore } from '../../stores/uiStore';
import { bridge } from '../../services/bridge';

/**
 * Custom frameless title bar.
 * Intentionally has NO minimize button (the native window is also non-minimizable).
 * Controls: Always on Top pin, Settings, Close (terminates the app).
 */
export function TitleBar() {
  const alwaysOnTop = useSettingsStore((s) => s.settings.alwaysOnTop);
  const setAlwaysOnTop = useSettingsStore((s) => s.setAlwaysOnTop);
  const panel = useUiStore((s) => s.panel);
  const togglePanel = useUiStore((s) => s.togglePanel);

  return (
    <header className="app-drag relative z-30 flex h-10 shrink-0 items-center justify-between px-3">
      <div className="flex items-center gap-2">
        <span
          className="inline-block h-2 w-2 rounded-full"
          style={{ background: 'var(--accent)', boxShadow: '0 0 8px var(--accent)' }}
        />
        <span className="text-[12px] font-semibold tracking-wide" style={{ color: 'var(--fg-muted)' }}>
          Pomodoro
        </span>
      </div>

      <div className="app-no-drag flex items-center gap-0.5">
        <button
          type="button"
          className={`icon-btn h-7 w-7 ${alwaysOnTop ? 'active' : ''}`}
          aria-pressed={alwaysOnTop}
          aria-label={alwaysOnTop ? 'Disable Always on Top' : 'Enable Always on Top'}
          title={alwaysOnTop ? 'Always on Top: On (click to disable)' : 'Always on Top: Off (click to pin)'}
          data-testid="pin-button"
          onClick={() => void setAlwaysOnTop(!alwaysOnTop)}
        >
          {alwaysOnTop ? <Pin size={14} /> : <PinOff size={14} />}
        </button>

        <button
          type="button"
          className={`icon-btn h-7 w-7 ${panel === 'settings' ? 'active' : ''}`}
          aria-pressed={panel === 'settings'}
          aria-label="Settings"
          title="Settings (Ctrl+,)"
          data-testid="settings-button"
          onClick={() => togglePanel('settings')}
        >
          <Settings size={14} />
        </button>

        <button
          type="button"
          className="icon-btn h-7 w-7 hover:!bg-[#e11d48]/85 hover:!text-white"
          aria-label="Close application"
          title="Close"
          data-testid="close-button"
          onClick={() => bridge().window.close()}
        >
          <X size={15} />
        </button>
      </div>
    </header>
  );
}
