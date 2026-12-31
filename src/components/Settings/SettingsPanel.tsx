import { useEffect, useState } from 'react';
import { FolderOpen, ImagePlus, RotateCcw, Trash2, Volume2, X } from 'lucide-react';
import type { AppInfo } from '../../../shared/ipc';
import {
  ACCENT_PRESETS,
  GRADIENT_PRESETS,
  SOLID_PRESETS,
  type BackgroundType,
  type RepeatMode,
  type SoundTone,
  type TextMode,
} from '../../types/settings';
import { useSettingsStore } from '../../stores/settingsStore';
import { useBackgroundStore } from '../../stores/backgroundStore';
import { useStatsStore } from '../../stores/statsStore';
import { useUiStore, toast } from '../../stores/uiStore';
import { DURATION_LIMITS } from '../../utils/sanitize';
import { playTone } from '../../services/sounds';
import { bridge, isDesktop } from '../../services/bridge';
import { NumberField, SectionTitle, Slider, Toggle } from '../ui/Controls';

const BG_TYPES: { id: BackgroundType; label: string }[] = [
  { id: 'gradient', label: 'Gradient' },
  { id: 'solid', label: 'Solid' },
  { id: 'image', label: 'Image' },
];

const TONES: { id: SoundTone; label: string }[] = [
  { id: 'chime', label: 'Chime' },
  { id: 'bell', label: 'Bell' },
  { id: 'soft', label: 'Soft' },
  { id: 'digital', label: 'Digital' },
];

export function SettingsPanel() {
  const settings = useSettingsStore((s) => s.settings);
  const patch = useSettingsStore((s) => s.patch);
  const patchSection = useSettingsStore((s) => s.patchSection);
  const setAlwaysOnTop = useSettingsStore((s) => s.setAlwaysOnTop);
  const resetSettings = useSettingsStore((s) => s.resetToDefaults);

  const images = useBackgroundStore((s) => s.images);
  const bgBusy = useBackgroundStore((s) => s.busy);
  const importImages = useBackgroundStore((s) => s.importImages);
  const selectImage = useBackgroundStore((s) => s.select);
  const removeImage = useBackgroundStore((s) => s.remove);

  const resetStats = useStatsStore((s) => s.reset);
  const setPanel = useUiStore((s) => s.setPanel);

  const [info, setInfo] = useState<AppInfo | null>(null);
  const [confirmResetAll, setConfirmResetAll] = useState(false);

  useEffect(() => {
    bridge()
      .app.info()
      .then(setInfo)
      .catch(() => {});
  }, []);

  const handleResetAll = async () => {
    try {
      await bridge().app.resetData();
      window.location.reload();
    } catch (err) {
      console.error(err);
      toast("Couldn't reset application data.", 'error');
    }
  };

  const bg = settings.background;

  return (
    <div
      className="modal-overlay fixed inset-0 z-40 flex flex-col bg-black/40"
      onClick={() => setPanel('none')}
    >
      <div
        className="glass-strong animate-fade-in flex max-h-full flex-col rounded-2xl shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Settings"
        data-testid="settings-panel"
      >
        <div
          className="flex shrink-0 items-center justify-between border-b px-4 py-3"
          style={{ borderColor: 'var(--border)' }}
        >
          <h2 className="text-[14px] font-semibold" style={{ color: 'var(--fg)' }}>
            Settings
          </h2>
          <button
            type="button"
            onClick={() => setPanel('none')}
            className="icon-btn h-7 w-7"
            aria-label="Close settings"
            data-testid="settings-close"
          >
            <X size={15} />
          </button>
        </div>

        <div className="thin-scroll flex flex-1 flex-col gap-5 overflow-y-auto px-4 py-4">
          {/* Native Window (Desktop only) */}
          {isDesktop() && (
            <section>
              <SectionTitle>Window</SectionTitle>
              <Toggle
                label="Always on Top"
                description="Keep Pomodoro above other application windows while you work. You can close it at any time."
                checked={settings.alwaysOnTop}
                onChange={(v) => void setAlwaysOnTop(v)}
                testId="settings-always-on-top"
              />
              <p className="mt-1 text-[11px] leading-snug" style={{ color: 'var(--fg-soft)' }}>
                Minimizing is disabled so the timer stays visible until you close the window.
              </p>
            </section>
          )}

          {/* Timer Durations */}
          <section>
            <SectionTitle>Timer Durations</SectionTitle>
            <div className="grid grid-cols-3 gap-2">
              <NumberField
                label="Focus"
                unit="min"
                min={DURATION_LIMITS.focus[0]}
                max={DURATION_LIMITS.focus[1]}
                value={settings.durations.focus}
                onChange={(v) => patchSection('durations', { focus: v })}
              />
              <NumberField
                label="Short break"
                unit="min"
                min={DURATION_LIMITS.shortBreak[0]}
                max={DURATION_LIMITS.shortBreak[1]}
                value={settings.durations.shortBreak}
                onChange={(v) => patchSection('durations', { shortBreak: v })}
              />
              <NumberField
                label="Long break"
                unit="min"
                min={DURATION_LIMITS.longBreak[0]}
                max={DURATION_LIMITS.longBreak[1]}
                value={settings.durations.longBreak}
                onChange={(v) => patchSection('durations', { longBreak: v })}
              />
            </div>
            <div className="mt-2">
              <Slider
                label="Long break interval"
                min={1}
                max={12}
                value={settings.longBreakInterval}
                format={(v) => `Every ${v} ${v === 1 ? 'session' : 'sessions'}`}
                onChange={(v) => patch({ longBreakInterval: v })}
              />
            </div>
          </section>

          {/* Sessions */}
          <section>
            <SectionTitle>Sessions</SectionTitle>
            <Toggle
              label="Auto-start breaks"
              description="Begin short or long breaks immediately when a focus session ends."
              checked={settings.autoStartBreaks}
              onChange={(v) => patch({ autoStartBreaks: v })}
            />
            <Toggle
              label="Auto-start focus sessions"
              description="Start the next focus session right after a break finishes."
              checked={settings.autoStartFocus}
              onChange={(v) => patch({ autoStartFocus: v })}
            />
          </section>

          {/* Notifications & Sound */}
          <section>
            <SectionTitle>Notifications & Sound</SectionTitle>
            <Toggle
              label="Desktop notifications"
              description="Show a native notification when a session completes."
              checked={settings.notifications}
              onChange={(v) => patch({ notifications: v })}
            />
            <Toggle
              label="Completion sound"
              checked={settings.sound.enabled}
              onChange={(v) => patchSection('sound', { enabled: v })}
            />
            {settings.sound.enabled && (
              <div className="mt-2 flex flex-col gap-2">
                <div className="flex items-center gap-1.5">
                  {TONES.map((t) => {
                    const active = settings.sound.tone === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          patchSection('sound', { tone: t.id });
                          playTone(t.id, settings.sound.volume);
                        }}
                        className="flex-1 cursor-pointer rounded-lg border py-1 text-[11px] font-medium transition"
                        style={{
                          borderColor: active ? 'var(--accent)' : 'var(--border)',
                          background: active ? 'var(--accent)' : 'transparent',
                          color: active ? '#fff' : 'var(--fg-muted)',
                        }}
                      >
                        {t.label}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    className="icon-btn h-7 w-7 shrink-0"
                    title="Preview sound"
                    aria-label="Preview sound"
                    onClick={() => playTone(settings.sound.tone, settings.sound.volume)}
                  >
                    <Volume2 size={13} />
                  </button>
                </div>
                <Slider
                  label="Sound volume"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.sound.volume}
                  format={(v) => `${Math.round(v * 100)}%`}
                  onChange={(v) => patchSection('sound', { volume: v })}
                />
              </div>
            )}
          </section>

          {/* Background */}
          <section>
            <SectionTitle>Background</SectionTitle>
            <div className="mb-3 flex gap-1 rounded-full p-1" style={{ background: 'var(--surface-hover)' }}>
              {BG_TYPES.map((t) => {
                const active = bg.type === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => patchSection('background', { type: t.id })}
                    className="flex-1 cursor-pointer rounded-full py-1 text-[11px] font-medium transition"
                    style={{
                      background: active ? 'var(--accent)' : 'transparent',
                      color: active ? '#fff' : 'var(--fg-muted)',
                    }}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>

            {bg.type === 'gradient' && (
              <div className="flex flex-col gap-2">
                <div className="grid grid-cols-4 gap-2">
                  {GRADIENT_PRESETS.map((g, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => patchSection('background', { gradient: g })}
                      className="h-9 cursor-pointer rounded-lg border-2 transition hover:scale-105"
                      style={{
                        background: `linear-gradient(${g.angle}deg, ${g.from}, ${g.to})`,
                        borderColor:
                          bg.gradient.from === g.from && bg.gradient.to === g.to
                            ? 'var(--accent)'
                            : 'transparent',
                      }}
                      aria-label={`Gradient preset ${i + 1}`}
                    />
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <label className="flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-[11px]" style={{ borderColor: 'var(--border)' }}>
                    <span style={{ color: 'var(--fg-muted)' }}>Start</span>
                    <input
                      type="color"
                      value={bg.gradient.from}
                      onChange={(e) =>
                        patchSection('background', { gradient: { ...bg.gradient, from: e.target.value } })
                      }
                      className="h-5 w-7 cursor-pointer border-0 bg-transparent"
                    />
                  </label>
                  <label className="flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-[11px]" style={{ borderColor: 'var(--border)' }}>
                    <span style={{ color: 'var(--fg-muted)' }}>End</span>
                    <input
                      type="color"
                      value={bg.gradient.to}
                      onChange={(e) =>
                        patchSection('background', { gradient: { ...bg.gradient, to: e.target.value } })
                      }
                      className="h-5 w-7 cursor-pointer border-0 bg-transparent"
                    />
                  </label>
                </div>
                <Slider
                  label="Angle"
                  min={0}
                  max={360}
                  value={bg.gradient.angle}
                  format={(v) => `${v}°`}
                  onChange={(v) => patchSection('background', { gradient: { ...bg.gradient, angle: v } })}
                />
              </div>
            )}

            {bg.type === 'solid' && (
              <div className="flex flex-col gap-2">
                <div className="grid grid-cols-4 gap-2">
                  {SOLID_PRESETS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => patchSection('background', { solid: hex })}
                      className="h-8 cursor-pointer rounded-lg border-2 transition hover:scale-105"
                      style={{
                        backgroundColor: hex,
                        borderColor: bg.solid === hex ? 'var(--accent)' : 'rgba(128,128,128,0.25)',
                      }}
                      aria-label={`Color ${hex}`}
                    />
                  ))}
                </div>
                <label className="flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-[12px]" style={{ borderColor: 'var(--border)' }}>
                  <span style={{ color: 'var(--fg-muted)' }}>Custom color</span>
                  <input
                    type="color"
                    value={bg.solid}
                    onChange={(e) => patchSection('background', { solid: e.target.value })}
                    className="h-5 w-8 cursor-pointer border-0 bg-transparent"
                  />
                </label>
              </div>
            )}

            {bg.type === 'image' && (
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  disabled={bgBusy}
                  onClick={() => void importImages()}
                  className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed py-2.5 text-[12px] font-medium transition hover:bg-white/5 disabled:opacity-50"
                  style={{ borderColor: 'var(--border)', color: 'var(--fg)' }}
                >
                  <ImagePlus size={14} />
                  <span>{bgBusy ? 'Importing…' : 'Import local image'}</span>
                </button>

                {images.length > 0 && (
                  <div className="grid grid-cols-3 gap-2">
                    {images.map((img) => {
                      const active = bg.imageId === img.id;
                      return (
                        <div key={img.id} className="group relative aspect-video overflow-hidden rounded-lg">
                          <button
                            type="button"
                            onClick={() => selectImage(img.id)}
                            className="h-full w-full cursor-pointer border-2 rounded-lg overflow-hidden"
                            style={{ borderColor: active ? 'var(--accent)' : 'transparent' }}
                            title={img.name}
                          >
                            <img src={img.url} alt={img.name} className="h-full w-full object-cover" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void removeImage(img.id)}
                            aria-label={`Remove ${img.name}`}
                            className="absolute top-1 right-1 hidden h-5 w-5 cursor-pointer items-center justify-center rounded-full bg-black/70 text-white group-hover:flex"
                          >
                            <Trash2 size={10} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="mt-1 flex gap-1.5">
                  {(['cover', 'contain'] as const).map((fit) => (
                    <button
                      key={fit}
                      type="button"
                      onClick={() => patchSection('background', { fit })}
                      className="flex-1 cursor-pointer rounded-lg border py-1 text-[11px] font-medium capitalize"
                      style={{
                        borderColor: bg.fit === fit ? 'var(--accent)' : 'var(--border)',
                        background: bg.fit === fit ? 'var(--accent)' : 'transparent',
                        color: bg.fit === fit ? '#fff' : 'var(--fg-muted)',
                      }}
                    >
                      {fit}
                    </button>
                  ))}
                </div>

                <Slider
                  label="Position X"
                  min={0}
                  max={100}
                  value={bg.posX}
                  format={(v) => `${Math.round(v)}%`}
                  onChange={(v) => patchSection('background', { posX: v })}
                />
                <Slider
                  label="Position Y"
                  min={0}
                  max={100}
                  value={bg.posY}
                  format={(v) => `${Math.round(v)}%`}
                  onChange={(v) => patchSection('background', { posY: v })}
                />
                <Slider
                  label="Scale"
                  min={1}
                  max={3}
                  step={0.05}
                  value={bg.scale}
                  format={(v) => `${v.toFixed(2)}×`}
                  onChange={(v) => patchSection('background', { scale: v })}
                />
                <Slider
                  label="Opacity"
                  min={0.1}
                  max={1}
                  step={0.05}
                  value={bg.opacity}
                  format={(v) => `${Math.round(v * 100)}%`}
                  onChange={(v) => patchSection('background', { opacity: v })}
                />
                <Slider
                  label="Blur"
                  min={0}
                  max={24}
                  value={bg.blur}
                  format={(v) => `${v}px`}
                  onChange={(v) => patchSection('background', { blur: v })}
                />
              </div>
            )}

            <div className="mt-2">
              <Slider
                label="Dim overlay (readability)"
                min={0}
                max={0.8}
                step={0.05}
                value={bg.dim}
                format={(v) => `${Math.round(v * 100)}%`}
                onChange={(v) => patchSection('background', { dim: v })}
              />
            </div>
          </section>

          {/* Appearance */}
          <section>
            <SectionTitle>Appearance</SectionTitle>
            <div className="mb-2">
              <span className="mb-1.5 block text-[12px]" style={{ color: 'var(--fg-muted)' }}>
                Accent color
              </span>
              <div className="flex flex-wrap gap-2">
                {ACCENT_PRESETS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => patchSection('appearance', { accent: hex })}
                    className="h-6 w-6 cursor-pointer rounded-full border-2 transition hover:scale-110"
                    style={{
                      backgroundColor: hex,
                      borderColor: settings.appearance.accent === hex ? 'var(--fg)' : 'transparent',
                    }}
                    aria-label={`Accent ${hex}`}
                  />
                ))}
              </div>
            </div>

            <div className="mb-2">
              <span className="mb-1.5 block text-[12px]" style={{ color: 'var(--fg-muted)' }}>
                Text contrast
              </span>
              <div className="flex gap-1.5">
                {(['auto', 'light', 'dark'] as TextMode[]).map((mode) => {
                  const active = settings.appearance.textMode === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => patchSection('appearance', { textMode: mode })}
                      className="flex-1 cursor-pointer rounded-lg border py-1 text-[11px] font-medium capitalize"
                      style={{
                        borderColor: active ? 'var(--accent)' : 'var(--border)',
                        background: active ? 'var(--accent)' : 'transparent',
                        color: active ? '#fff' : 'var(--fg-muted)',
                      }}
                    >
                      {mode}
                    </button>
                  );
                })}
              </div>
            </div>

            <Toggle
              label="Show tasks panel"
              checked={settings.appearance.showTasks}
              onChange={(v) => patchSection('appearance', { showTasks: v })}
            />
            <Toggle
              label="Show music bar"
              checked={settings.appearance.showMusic}
              onChange={(v) => patchSection('appearance', { showMusic: v })}
            />
            <Toggle
              label="Reduce motion"
              checked={settings.appearance.reduceMotion}
              onChange={(v) => patchSection('appearance', { reduceMotion: v })}
            />
          </section>

          {/* Music */}
          <section>
            <SectionTitle>Music</SectionTitle>
            <Slider
              label="Default volume"
              min={0}
              max={1}
              step={0.05}
              value={settings.music.volume}
              format={(v) => `${Math.round(v * 100)}%`}
              onChange={(v) => patchSection('music', { volume: v })}
            />
            <div className="my-1 flex items-center justify-between py-1 text-[12px]">
              <span style={{ color: 'var(--fg-muted)' }}>Repeat mode</span>
              <select
                value={settings.music.repeat}
                onChange={(e) => patchSection('music', { repeat: e.target.value as RepeatMode })}
                className="rounded-lg border bg-black/20 px-2 py-1 text-[11px]"
                style={{ borderColor: 'var(--border)', color: 'var(--fg)' }}
              >
                <option value="off">Off</option>
                <option value="all">Repeat playlist</option>
                <option value="one">Repeat track</option>
              </select>
            </div>
            <Toggle
              label="Play music when focus starts"
              checked={settings.music.playOnFocus}
              onChange={(v) => patchSection('music', { playOnFocus: v })}
            />
            <Toggle
              label="Pause music on breaks"
              checked={settings.music.pauseOnBreak}
              onChange={(v) => patchSection('music', { pauseOnBreak: v })}
            />
            <Toggle
              label="Remember playback position"
              checked={settings.music.rememberPosition}
              onChange={(v) => patchSection('music', { rememberPosition: v })}
            />
          </section>

          {/* Data */}
          <section>
            <SectionTitle>Data & Storage</SectionTitle>
            <div className="flex flex-col gap-2">
              {isDesktop() && (
                <button
                  type="button"
                  onClick={() => void bridge().app.openDataFolder()}
                  className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border py-1.5 text-[12px] font-medium transition hover:bg-white/5"
                  style={{ borderColor: 'var(--border)', color: 'var(--fg)' }}
                >
                  <FolderOpen size={13} />
                  <span>Open data folder</span>
                </button>
              )}

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    resetSettings();
                    toast('Settings reset to defaults', 'info');
                  }}
                  className="flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border py-1.5 text-[11px] font-medium transition hover:bg-white/5"
                  style={{ borderColor: 'var(--border)', color: 'var(--fg-muted)' }}
                >
                  <RotateCcw size={12} />
                  <span>Reset settings</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    resetStats();
                    toast('Session statistics cleared', 'info');
                  }}
                  className="flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border py-1.5 text-[11px] font-medium transition hover:bg-white/5"
                  style={{ borderColor: 'var(--border)', color: 'var(--fg-muted)' }}
                >
                  <Trash2 size={12} />
                  <span>Clear stats</span>
                </button>
              </div>

              {!confirmResetAll ? (
                <button
                  type="button"
                  onClick={() => setConfirmResetAll(true)}
                  className="cursor-pointer rounded-lg border py-1.5 text-[11px] font-medium transition hover:bg-white/5"
                  style={{ borderColor: 'var(--danger)', color: 'var(--danger)' }}
                >
                  Reset all app data…
                </button>
              ) : (
                <div className="flex items-center justify-between gap-2 rounded-lg border p-2" style={{ borderColor: 'var(--danger)' }}>
                  <span className="text-[11px]" style={{ color: 'var(--fg)' }}>
                    Delete tasks, settings &amp; images?
                  </span>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => setConfirmResetAll(false)}
                      className="cursor-pointer rounded px-2 py-1 text-[11px]"
                      style={{ color: 'var(--fg-muted)' }}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleResetAll()}
                      className="cursor-pointer rounded bg-[#e11d48] px-2 py-1 text-[11px] font-medium text-white"
                    >
                      Confirm
                    </button>
                  </div>
                </div>
              )}

              {info && (
                <p className="mt-1 text-[10px]" style={{ color: 'var(--fg-soft)' }}>
                  Pomodoro v{info.version} · Stored locally at {info.dataPath}
                </p>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
