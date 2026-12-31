import { ListMusic, Pause, Play, Repeat, Repeat1, Shuffle, SkipBack, SkipForward, Volume2, VolumeX } from 'lucide-react';
import { useMusicStore } from '../../stores/musicStore';
import { useSettingsStore } from '../../stores/settingsStore';
import { useUiStore } from '../../stores/uiStore';
import { formatTrackTime } from '../../utils/format';

export function MusicBar() {
  const tracks = useMusicStore((s) => s.tracks);
  const currentId = useMusicStore((s) => s.currentId);
  const playing = useMusicStore((s) => s.playing);
  const position = useMusicStore((s) => s.position);
  const duration = useMusicStore((s) => s.duration);
  const toggle = useMusicStore((s) => s.toggle);
  const prev = useMusicStore((s) => s.prev);
  const next = useMusicStore((s) => s.next);
  const seek = useMusicStore((s) => s.seek);
  const setVolume = useMusicStore((s) => s.setVolume);
  const toggleShuffle = useMusicStore((s) => s.toggleShuffle);
  const cycleRepeat = useMusicStore((s) => s.cycleRepeat);
  const importTracks = useMusicStore((s) => s.importTracks);

  const music = useSettingsStore((s) => s.settings.music);
  const panel = useUiStore((s) => s.panel);
  const togglePanel = useUiStore((s) => s.togglePanel);

  const current = tracks.find((t) => t.id === currentId) ?? null;
  const muted = music.volume <= 0.001;

  return (
    <footer className="glass relative z-20 mx-3 mb-3 shrink-0 rounded-2xl px-3 py-2" aria-label="Music player">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 sm:flex-nowrap">
        {/* Track info / empty import trigger */}
        <div className="min-w-[140px] flex-1">
          {current ? (
            <>
              <div className="truncate text-[12px] font-medium" style={{ color: 'var(--fg)' }} title={current.title}>
                {current.title}
              </div>
              <div className="tabular truncate text-[10px]" style={{ color: 'var(--fg-soft)' }}>
                {current.artist ? `${current.artist} · ` : ''}
                {formatTrackTime(position)} / {formatTrackTime(duration)}
              </div>
            </>
          ) : (
            <button
              type="button"
              onClick={() => (tracks.length ? togglePanel('playlist') : void importTracks())}
              className="cursor-pointer truncate text-left text-[12px] transition hover:underline"
              style={{ color: 'var(--fg-muted)' }}
            >
              {tracks.length ? `${tracks.length} tracks ready` : 'Add local music…'}
            </button>
          )}
        </div>

        {/* Playback controls */}
        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            className={`icon-btn touch-icon-btn h-7 w-7 ${music.shuffle ? 'active' : ''}`}
            aria-pressed={music.shuffle}
            aria-label="Shuffle"
            title="Shuffle"
            onClick={toggleShuffle}
          >
            <Shuffle size={12} />
          </button>

          <button
            type="button"
            className="icon-btn touch-icon-btn h-7 w-7"
            aria-label="Previous track"
            title="Previous"
            disabled={!tracks.length}
            onClick={prev}
          >
            <SkipBack size={13} />
          </button>

          <button
            type="button"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-white transition active:scale-95 disabled:opacity-40"
            style={{ background: 'var(--accent)' }}
            aria-label={playing ? 'Pause music' : 'Play music'}
            title={playing ? 'Pause' : 'Play'}
            disabled={!tracks.length}
            onClick={toggle}
          >
            {playing ? <Pause size={13} fill="currentColor" /> : <Play size={13} fill="currentColor" />}
          </button>

          <button
            type="button"
            className="icon-btn touch-icon-btn h-7 w-7"
            aria-label="Next track"
            title="Next"
            disabled={!tracks.length}
            onClick={() => next(false)}
          >
            <SkipForward size={13} />
          </button>

          <button
            type="button"
            className={`icon-btn touch-icon-btn h-7 w-7 ${music.repeat !== 'off' ? 'active' : ''}`}
            aria-label={`Repeat: ${music.repeat}`}
            title={`Repeat: ${music.repeat}`}
            onClick={cycleRepeat}
          >
            {music.repeat === 'one' ? <Repeat1 size={12} /> : <Repeat size={12} />}
          </button>

          <button
            type="button"
            className={`icon-btn touch-icon-btn ml-0.5 h-7 w-7 ${panel === 'playlist' ? 'active' : ''}`}
            aria-pressed={panel === 'playlist'}
            aria-label="Playlist"
            title="Playlist"
            onClick={() => togglePanel('playlist')}
          >
            <ListMusic size={13} />
          </button>
        </div>
      </div>

      {/* Seek & compact volume row */}
      <div className="mt-1.5 flex items-center gap-2">
        <input
          type="range"
          className="pomo-range flex-1"
          aria-label="Seek"
          min={0}
          max={duration > 0 ? duration : 1}
          step={0.1}
          value={duration > 0 ? Math.min(position, duration) : 0}
          disabled={!current || duration <= 0}
          onChange={(e) => seek(Number(e.target.value))}
        />
        <div className="flex w-16 shrink-0 items-center gap-1">
          <button
            type="button"
            className="icon-btn h-5 w-5 shrink-0"
            aria-label={muted ? 'Unmute' : 'Mute'}
            onClick={() => setVolume(muted ? 0.7 : 0)}
          >
            {muted ? <VolumeX size={12} /> : <Volume2 size={12} />}
          </button>
          <input
            type="range"
            className="pomo-range"
            aria-label="Volume"
            min={0}
            max={1}
            step={0.01}
            value={music.volume}
            onChange={(e) => setVolume(Number(e.target.value))}
          />
        </div>
      </div>
    </footer>
  );
}
