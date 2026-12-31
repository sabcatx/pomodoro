import type { PomodoroBridge } from '../../shared/ipc';
import { getWebBridge } from './webBridge';

declare global {
  interface Window {
    pomodoro?: PomodoroBridge;
  }
}

/** True when running inside the Electron desktop shell. */
export const isDesktop = () => typeof window !== 'undefined' && !!window.pomodoro;
export const hasBridge = () => typeof window !== 'undefined';

/** Typed access to the active platform bridge (Electron IPC on desktop, IndexedDB/localStorage on mobile & web). */
export function bridge(): PomodoroBridge {
  if (typeof window !== 'undefined' && window.pomodoro) return window.pomodoro;
  return getWebBridge();
}
