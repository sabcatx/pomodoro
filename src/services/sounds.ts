import type { SoundTone } from '../types/settings';

/**
 * Completion sounds are synthesised with the Web Audio API — no bundled audio
 * assets, nothing to go missing, and no licensing concerns.
 */

let ctx: AudioContext | null = null;

function getContext(): AudioContext | null {
  try {
    if (!ctx) ctx = new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch (err) {
    console.warn('[sounds] Web Audio unavailable', err);
    return null;
  }
}

interface Note {
  freq: number;
  at: number;
  length: number;
  type: OscillatorType;
  gain: number;
}

const TONES: Record<SoundTone, Note[]> = {
  chime: [
    { freq: 880, at: 0, length: 1.1, type: 'sine', gain: 0.5 },
    { freq: 1318.5, at: 0.18, length: 1.4, type: 'sine', gain: 0.45 },
  ],
  bell: [
    { freq: 523.25, at: 0, length: 2.2, type: 'sine', gain: 0.5 },
    { freq: 1046.5, at: 0, length: 1.4, type: 'sine', gain: 0.18 },
    { freq: 1567.98, at: 0, length: 0.9, type: 'sine', gain: 0.08 },
    { freq: 659.25, at: 0.45, length: 2.0, type: 'sine', gain: 0.4 },
  ],
  soft: [
    { freq: 440, at: 0, length: 1.6, type: 'triangle', gain: 0.35 },
    { freq: 554.37, at: 0.3, length: 1.6, type: 'triangle', gain: 0.3 },
    { freq: 659.25, at: 0.6, length: 2.0, type: 'triangle', gain: 0.28 },
  ],
  digital: [
    { freq: 1200, at: 0, length: 0.12, type: 'square', gain: 0.12 },
    { freq: 1200, at: 0.22, length: 0.12, type: 'square', gain: 0.12 },
    { freq: 1600, at: 0.44, length: 0.2, type: 'square', gain: 0.12 },
  ],
};

export function playTone(tone: SoundTone, volume: number): void {
  const ac = getContext();
  if (!ac || volume <= 0) return;
  const master = ac.createGain();
  master.gain.value = Math.min(1, Math.max(0, volume));
  master.connect(ac.destination);
  const t0 = ac.currentTime + 0.02;
  for (const note of TONES[tone] ?? TONES.chime) {
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = note.type;
    osc.frequency.value = note.freq;
    const start = t0 + note.at;
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(note.gain, start + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, start + note.length);
    osc.connect(g).connect(master);
    osc.start(start);
    osc.stop(start + note.length + 0.05);
  }
}
