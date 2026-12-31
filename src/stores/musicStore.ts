import { create } from 'zustand';
import type { Track } from '../../shared/ipc';
import type { PlayerDoc } from '../types/models';
import { bridge } from '../services/bridge';
import { getSettings, useSettingsStore } from './settingsStore';
import { toast } from './uiStore';
import { moveItem } from './tasksStore';

/**
 * Local music player. A single HTMLAudioElement plays tracks served by the main
 * process over the pomo-media:// protocol (with HTTP range support for seeking).
 * Playback preferences (volume, shuffle, repeat) live in settings.
 */

interface MusicState {
  tracks: Track[];
  currentId: string | null;
  playing: boolean;
  position: number;
  duration: number;
  busy: boolean;
  load: () => Promise<void>;
  restore: (doc: PlayerDoc) => void;
  importTracks: () => Promise<void>;
  remove: (id: string) => Promise<void>;
  reorder: (activeId: string, overId: string) => Promise<void>;
  clear: () => Promise<void>;
  playTrack: (id: string, opts?: { autoplay?: boolean; startAt?: number }) => boolean;
  toggle: () => void;
  play: () => void;
  pause: () => void;
  playIfIdle: () => void;
  next: (auto?: boolean) => void;
  prev: () => void;
  seek: (seconds: number) => void;
  setVolume: (v: number) => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  snapshot: () => PlayerDoc;
}

const audio: HTMLAudioElement | null = typeof Audio !== 'undefined' ? new Audio() : null;
if (audio) audio.preload = 'metadata';

let pendingSeek = 0;
let consecutiveErrors = 0;
/** True while the user expects audio to be playing (used to auto-skip broken files). */
let wantsPlayback = false;
const history: string[] = [];

const playable = (tracks: Track[]) => tracks.filter((t) => !t.missing);

function safePlay() {
  if (!audio) return;
  wantsPlayback = true;
  audio.play().catch((err: DOMException) => {
    // AbortError just means a newer src replaced this one — not a real failure.
    if (err?.name !== 'AbortError') console.warn('[music] play failed', err);
  });
}

function unloadAudio() {
  if (!audio) return;
  audio.pause();
  audio.removeAttribute('src');
  audio.load();
}

export const useMusicStore = create<MusicState>((set, get) => ({
  tracks: [],
  currentId: null,
  playing: false,
  position: 0,
  duration: 0,
  busy: false,

  load: async () => {
    try {
      set({ tracks: await bridge().music.list() });
    } catch (err) {
      console.error(err);
      toast("Couldn't load the playlist.", 'error');
    }
  },

  restore: (doc) => {
    const { tracks } = get();
    const t = tracks.find((x) => x.id === doc.currentId);
    if (!t || t.missing) return;
    const startAt = getSettings().music.rememberPosition ? doc.position : 0;
    get().playTrack(t.id, { autoplay: false, startAt });
  },

  importTracks: async () => {
    set({ busy: true });
    try {
      const res = await bridge().music.import();
      const tracks = await bridge().music.list();
      set({ tracks });
      if (res.added.length) toast(`Added ${res.added.length} track${res.added.length > 1 ? 's' : ''}`, 'success');
      if (res.errors.length) toast(res.errors.slice(0, 2).join(' · '), 'error');
      if (!get().currentId && res.added[0]) get().playTrack(res.added[0].id, { autoplay: false });
    } catch (err) {
      console.error(err);
      toast("Couldn't import music.", 'error');
    } finally {
      set({ busy: false });
    }
  },

  remove: async (id) => {
    if (get().currentId === id) {
      unloadAudio();
      set({ currentId: null, playing: false, position: 0, duration: 0 });
    }
    try {
      set({ tracks: await bridge().music.remove(id) });
    } catch (err) {
      console.error(err);
      toast("Couldn't remove the track.", 'error');
    }
  },

  reorder: async (activeId, overId) => {
    const { tracks } = get();
    const next = moveItem(
      tracks,
      tracks.findIndex((t) => t.id === activeId),
      tracks.findIndex((t) => t.id === overId),
    );
    set({ tracks: next });
    try {
      set({ tracks: await bridge().music.reorder(next.map((t) => t.id)) });
    } catch (err) {
      console.error(err);
      toast("Couldn't save the new order.", 'error');
    }
  },

  clear: async () => {
    unloadAudio();
    set({ currentId: null, playing: false, position: 0, duration: 0 });
    try {
      set({ tracks: await bridge().music.clear() });
    } catch (err) {
      console.error(err);
    }
  },

  playTrack: (id, opts = {}) => {
    const { autoplay = true, startAt = 0 } = opts;
    const track = get().tracks.find((t) => t.id === id);
    if (!audio || !track) return false;
    if (track.missing) {
      toast(`“${track.title}” can't be found. It may have been moved or deleted.`, 'error');
      return false;
    }
    if (get().currentId !== id || !audio.src) {
      audio.src = track.url;
      pendingSeek = startAt;
      set({ currentId: id, position: startAt, duration: 0 });
    } else if (startAt) {
      audio.currentTime = startAt;
    }
    if (autoplay) safePlay();
    return true;
  },

  toggle: () => {
    if (!audio) return;
    if (!get().currentId || !audio.src) return get().play();
    if (audio.paused) safePlay();
    else {
      wantsPlayback = false;
      audio.pause();
    }
  },

  play: () => {
    if (!audio) return;
    const { currentId, tracks } = get();
    if (currentId && audio.src) return safePlay();
    const list = playable(tracks);
    if (!list.length) {
      if (tracks.length) toast('None of the tracks in the playlist can be found.', 'error');
      return;
    }
    const first = getSettings().music.shuffle ? list[Math.floor(Math.random() * list.length)] : list[0];
    get().playTrack(first.id);
  },

  pause: () => {
    wantsPlayback = false;
    audio?.pause();
  },

  playIfIdle: () => {
    if (audio && audio.paused && playable(get().tracks).length) get().play();
  },

  next: (auto = false) => {
    if (!audio) return;
    const { tracks, currentId } = get();
    const { shuffle, repeat } = getSettings().music;
    const list = playable(tracks);
    if (!list.length) {
      audio.pause();
      return;
    }
    if (auto && repeat === 'one' && currentId) {
      audio.currentTime = 0;
      return safePlay();
    }
    let nextId: string;
    if (shuffle && list.length > 1) {
      const options = list.filter((t) => t.id !== currentId);
      nextId = options[Math.floor(Math.random() * options.length)].id;
    } else {
      const idx = list.findIndex((t) => t.id === currentId);
      let n = idx + 1;
      if (n >= list.length) {
        if (auto && repeat === 'off') {
          wantsPlayback = false;
          audio.pause();
          audio.currentTime = 0;
          set({ position: 0 });
          return;
        }
        n = 0;
      }
      nextId = list[n].id;
    }
    if (currentId) history.push(currentId);
    if (history.length > 100) history.shift();
    if (nextId === currentId) {
      audio.currentTime = 0;
      safePlay();
    } else {
      get().playTrack(nextId);
    }
  },

  prev: () => {
    if (!audio) return;
    if (audio.currentTime > 3) {
      audio.currentTime = 0;
      return;
    }
    const { tracks, currentId } = get();
    const list = playable(tracks);
    if (!list.length) return;
    const wasPlaying = !audio.paused;
    let prevId: string | undefined;
    if (getSettings().music.shuffle) {
      while (history.length && !prevId) {
        const h = history.pop()!;
        if (list.some((t) => t.id === h)) prevId = h;
      }
    }
    if (!prevId) {
      const idx = list.findIndex((t) => t.id === currentId);
      prevId = list[(idx - 1 + list.length) % list.length].id;
    }
    get().playTrack(prevId, { autoplay: wasPlaying || !currentId });
  },

  seek: (seconds) => {
    if (!audio || !get().currentId) return;
    const max = Number.isFinite(audio.duration) ? audio.duration : get().duration;
    const t = Math.min(Math.max(0, seconds), max || 0);
    audio.currentTime = t;
    set({ position: t });
  },

  setVolume: (v) => useSettingsStore.getState().patchSection('music', { volume: v }),
  toggleShuffle: () => useSettingsStore.getState().patchSection('music', { shuffle: !getSettings().music.shuffle }),
  cycleRepeat: () => {
    const order = ['off', 'all', 'one'] as const;
    const cur = getSettings().music.repeat;
    useSettingsStore.getState().patchSection('music', { repeat: order[(order.indexOf(cur) + 1) % order.length] });
  },

  snapshot: () => ({
    currentId: get().currentId,
    position: audio && Number.isFinite(audio.currentTime) ? audio.currentTime : get().position,
  }),
}));

// ----- Audio element → store -----
if (audio) {
  audio.addEventListener('play', () => useMusicStore.setState({ playing: true }));
  audio.addEventListener('playing', () => {
    consecutiveErrors = 0;
  });
  audio.addEventListener('pause', () => useMusicStore.setState({ playing: false }));
  audio.addEventListener('timeupdate', () => useMusicStore.setState({ position: audio.currentTime }));
  audio.addEventListener('loadedmetadata', () => {
    useMusicStore.setState({ duration: Number.isFinite(audio.duration) ? audio.duration : 0 });
    if (pendingSeek > 0 && pendingSeek < audio.duration) audio.currentTime = pendingSeek;
    pendingSeek = 0;
  });
  audio.addEventListener('durationchange', () => {
    if (Number.isFinite(audio.duration)) useMusicStore.setState({ duration: audio.duration });
  });
  audio.addEventListener('ended', () => useMusicStore.getState().next(true));
  audio.addEventListener('error', async () => {
    const state = useMusicStore.getState();
    if (!state.currentId || !audio.getAttribute('src')) return;
    const failed = state.tracks.find((t) => t.id === state.currentId);
    const wasTryingToPlay = wantsPlayback;
    consecutiveErrors += 1;
    // Ask main which files actually exist now, so missing ones get flagged.
    let tracks = state.tracks;
    try {
      tracks = await bridge().music.list();
    } catch {
      /* keep old list */
    }
    const nowMissing = tracks.find((t) => t.id === failed?.id)?.missing;
    useMusicStore.setState({ tracks, playing: false });
    toast(
      nowMissing
        ? `“${failed?.title ?? 'Track'}” is missing. It may have been moved or deleted.`
        : `“${failed?.title ?? 'Track'}” couldn't be played (unsupported or damaged file).`,
      'error',
    );
    if (wasTryingToPlay && consecutiveErrors < playable(tracks).length + 1 && playable(tracks).length > 0) {
      useMusicStore.getState().next(true);
    } else {
      unloadAudio();
      useMusicStore.setState({ currentId: null, position: 0, duration: 0 });
    }
  });

  // Volume follows settings.
  const applyVolume = () => {
    audio.volume = getSettings().music.volume;
  };
  applyVolume();
  useSettingsStore.subscribe((s, prev) => {
    if (s.settings.music.volume !== prev.settings.music.volume) applyVolume();
  });
}

// ----- OS media controls (keyboard media keys, Windows media overlay) -----
if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
  const ms = navigator.mediaSession;
  const actions: [MediaSessionAction, MediaSessionActionHandler][] = [
    ['play', () => useMusicStore.getState().play()],
    ['pause', () => useMusicStore.getState().pause()],
    ['nexttrack', () => useMusicStore.getState().next()],
    ['previoustrack', () => useMusicStore.getState().prev()],
    ['seekto', (d) => d.seekTime !== undefined && useMusicStore.getState().seek(d.seekTime)],
  ];
  for (const [action, handler] of actions) {
    try {
      ms.setActionHandler(action, handler);
    } catch {
      /* unsupported action */
    }
  }
  useMusicStore.subscribe((s, prev) => {
    if (s.currentId !== prev.currentId || s.tracks !== prev.tracks) {
      const t = s.tracks.find((x) => x.id === s.currentId);
      ms.metadata = t ? new MediaMetadata({ title: t.title, artist: t.artist ?? '', album: 'Pomodoro' }) : null;
    }
    if (s.playing !== prev.playing) ms.playbackState = s.playing ? 'playing' : 'paused';
  });
}
