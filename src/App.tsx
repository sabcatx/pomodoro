import { useEffect } from 'react';
import { useBootstrap } from './hooks/useBootstrap';
import { useContrast } from './hooks/useContrast';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { useTimerTicker } from './hooks/useTimerTicker';
import { useSettingsStore } from './stores/settingsStore';
import { useUiStore } from './stores/uiStore';
import { BackgroundLayer } from './components/Background/BackgroundLayer';
import { TitleBar } from './components/TitleBar/TitleBar';
import { TimerDisplay } from './components/Timer/TimerDisplay';
import { TaskList } from './components/Tasks/TaskList';
import { IncompletePanel } from './components/Tasks/IncompletePanel';
import { TaskLogsPanel } from './components/Tasks/TaskLogsPanel';
import { MusicBar } from './components/Music/MusicBar';
import { PlaylistPanel } from './components/Music/PlaylistPanel';
import { SettingsPanel } from './components/Settings/SettingsPanel';
import { Toasts } from './components/ui/Toasts';

export function App() {
  const { state, error } = useBootstrap();
  const contrast = useContrast();
  const accent = useSettingsStore((s) => s.settings.appearance.accent);
  const showTasks = useSettingsStore((s) => s.settings.appearance.showTasks);
  const showMusic = useSettingsStore((s) => s.settings.appearance.showMusic);
  const reduceMotion = useSettingsStore((s) => s.settings.appearance.reduceMotion);
  const panel = useUiStore((s) => s.panel);

  useTimerTicker();
  useKeyboardShortcuts();

  useEffect(() => {
    document.documentElement.dataset.contrast = contrast;
  }, [contrast]);

  useEffect(() => {
    document.documentElement.style.setProperty('--accent', accent);
  }, [accent]);

  useEffect(() => {
    document.documentElement.classList.toggle('reduce-motion', reduceMotion);
  }, [reduceMotion]);

  if (state === 'loading') {
    return (
      <div className="flex h-full items-center justify-center bg-[#1a1420] text-xs text-white/60">
        Loading Pomodoro…
      </div>
    );
  }

  if (state === 'error') {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 bg-[#1a1420] p-6 text-center text-white/90">
        <h1 className="text-base font-semibold">Failed to start</h1>
        <p className="max-w-xs text-xs text-white/60">{error}</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="cursor-pointer rounded-full bg-[#ff7a59] px-4 py-1.5 text-xs font-medium text-white"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden">
      <BackgroundLayer />

      <TitleBar />

      <main className="relative z-10 flex min-h-0 flex-1 flex-col">
        <div className={showTasks ? 'shrink-0' : 'flex flex-1 flex-col justify-center'}>
          <TimerDisplay />
        </div>
        {showTasks && <TaskList />}
      </main>

      {showMusic && (
        <div className="safe-bottom shrink-0">
          <MusicBar />
        </div>
      )}

      {panel === 'settings' && <SettingsPanel />}
      {panel === 'playlist' && <PlaylistPanel />}
      {panel === 'incomplete' && <IncompletePanel />}
      {panel === 'logs' && <TaskLogsPanel />}
      <Toasts />
    </div>
  );
}
