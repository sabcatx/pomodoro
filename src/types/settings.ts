export type SessionMode = 'focus' | 'shortBreak' | 'longBreak';
export type RepeatMode = 'off' | 'all' | 'one';
export type SoundTone = 'chime' | 'bell' | 'soft' | 'digital';
export type BackgroundType = 'image' | 'solid' | 'gradient';
export type ImageFit = 'cover' | 'contain';
export type TextMode = 'auto' | 'light' | 'dark';

export interface GradientSpec {
  from: string;
  to: string;
  angle: number;
}

export interface BackgroundSettings {
  type: BackgroundType;
  imageId: string | null;
  fit: ImageFit;
  /** Focal point, 0–100 %. */
  posX: number;
  posY: number;
  /** Zoom factor, 1–3. */
  scale: number;
  /** Image opacity, 0.1–1. */
  opacity: number;
  /** Image blur in px, 0–24. */
  blur: number;
  /** Darkening scrim for readability, 0–0.8. */
  dim: number;
  solid: string;
  gradient: GradientSpec;
}

export interface Settings {
  version: 1;
  durations: Record<SessionMode, number>; // minutes
  longBreakInterval: number;
  autoStartBreaks: boolean;
  autoStartFocus: boolean;
  notifications: boolean;
  sound: { enabled: boolean; tone: SoundTone; volume: number };
  alwaysOnTop: boolean;
  appearance: {
    accent: string;
    textMode: TextMode;
    showTasks: boolean;
    showMusic: boolean;
    reduceMotion: boolean;
  };
  background: BackgroundSettings;
  music: {
    volume: number;
    shuffle: boolean;
    repeat: RepeatMode;
    playOnFocus: boolean;
    pauseOnBreak: boolean;
    rememberPosition: boolean;
  };
}

export const SESSION_LABELS: Record<SessionMode, string> = {
  focus: 'Focus',
  shortBreak: 'Short break',
  longBreak: 'Long break',
};

export const ACCENT_PRESETS = ['#ff7a59', '#f43f5e', '#f59e0b', '#a78bfa', '#34d399', '#38bdf8', '#f472b6', '#e2e8f0'];

export const GRADIENT_PRESETS: GradientSpec[] = [
  { from: '#2b1d3a', to: '#e0715c', angle: 160 },
  { from: '#0f2027', to: '#2c5364', angle: 150 },
  { from: '#1f1c2c', to: '#928dab', angle: 135 },
  { from: '#3a1c71', to: '#ffaf7b', angle: 145 },
  { from: '#0b3d2e', to: '#7fb77e', angle: 165 },
  { from: '#141e30', to: '#243b55', angle: 180 },
  { from: '#fbd3e9', to: '#bb377d', angle: 140 },
  { from: '#fdfcfb', to: '#e2d1c3', angle: 160 },
];

export const SOLID_PRESETS = ['#1a1420', '#0f172a', '#1c1917', '#14281d', '#3b1f2b', '#f5efe6', '#e8eef3', '#2d2a32'];

export const DEFAULT_SETTINGS: Settings = {
  version: 1,
  durations: { focus: 25, shortBreak: 5, longBreak: 15 },
  longBreakInterval: 4,
  autoStartBreaks: false,
  autoStartFocus: false,
  notifications: true,
  sound: { enabled: true, tone: 'chime', volume: 0.6 },
  alwaysOnTop: false,
  appearance: {
    accent: '#ff7a59',
    textMode: 'auto',
    showTasks: true,
    showMusic: true,
    reduceMotion: false,
  },
  background: {
    type: 'gradient',
    imageId: null,
    fit: 'cover',
    posX: 50,
    posY: 50,
    scale: 1,
    opacity: 1,
    blur: 0,
    dim: 0.25,
    solid: '#1a1420',
    gradient: GRADIENT_PRESETS[0],
  },
  music: {
    volume: 0.7,
    shuffle: false,
    repeat: 'all',
    playOnFocus: false,
    pauseOnBreak: false,
    rememberPosition: true,
  },
};
