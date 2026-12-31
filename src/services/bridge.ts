import type { PomodoroBridge } from '../../shared/ipc';

declare global {
  interface Window {
    pomodoro?: PomodoroBridge;
  }
}

export const hasBridge = () => typeof window !== 'undefined' && !!window.pomodoro;

/** Typed access to the preload bridge. The renderer has no other route to the OS. */
export function bridge(): PomodoroBridge {
  if (!window.pomodoro) throw new Error('Desktop bridge unavailable. Run the app through Electron.');
  return window.pomodoro;
}
