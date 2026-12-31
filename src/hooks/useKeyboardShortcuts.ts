import { useEffect } from 'react';
import { useTimerStore } from '../stores/timerStore';
import { useUiStore } from '../stores/uiStore';

const isTyping = (el: EventTarget | null) => {
  const node = el as HTMLElement | null;
  if (!node) return false;
  const tag = node.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || node.isContentEditable;
};

/**
 * Global shortcuts:
 *  Space — start / pause    R — reset    Esc — close panels    Ctrl+, — settings
 */
export function useKeyboardShortcuts(): void {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const ui = useUiStore.getState();
      if (e.key === 'Escape' && ui.panel !== 'none') {
        ui.setPanel('none');
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key === ',') {
        e.preventDefault();
        ui.togglePanel('settings');
        return;
      }
      if (isTyping(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
      // Don't hijack Space on focused buttons/sliders — they have their own meaning.
      const focused = e.target as HTMLElement | null;
      const onControl = focused && focused !== document.body && focused.tagName !== 'MAIN';
      if (e.code === 'Space' && !onControl && ui.panel === 'none') {
        e.preventDefault();
        useTimerStore.getState().toggle();
      } else if (e.key.toLowerCase() === 'r' && ui.panel === 'none') {
        useTimerStore.getState().reset();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
