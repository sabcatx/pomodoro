import {
  DndContext,
  MouseSensor,
  TouchSensor,
  KeyboardSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { AlertTriangle, GripVertical, Plus, Trash2, Volume2, X } from 'lucide-react';
import type { Track } from '../../../shared/ipc';
import { useMusicStore } from '../../stores/musicStore';
import { useUiStore } from '../../stores/uiStore';

function SortableTrackRow({ track, active, playing }: { track: Track; active: boolean; playing: boolean }) {
  const playTrack = useMusicStore((s) => s.playTrack);
  const remove = useMusicStore((s) => s.remove);
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: track.id });

  return (
    <li
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.65 : track.missing ? 0.55 : 1,
        background: active ? 'var(--surface-hover)' : undefined,
      }}
      className="group flex items-center gap-1.5 rounded-lg px-1.5 py-1.5"
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        className="icon-btn touch-actions h-6 w-5 shrink-0 cursor-grab touch-none opacity-40 group-hover:opacity-90"
        aria-label="Drag to reorder"
      >
        <GripVertical size={12} />
      </button>

      <button
        type="button"
        onClick={() => playTrack(track.id)}
        className="min-w-0 flex-1 cursor-pointer text-left"
      >
        <div
          className="flex items-center gap-1.5 truncate text-[12px] font-medium"
          style={{ color: active ? 'var(--accent)' : 'var(--fg)' }}
        >
          {active && playing && <Volume2 size={11} className="shrink-0" />}
          {track.missing && <AlertTriangle size={11} style={{ color: 'var(--danger)' }} className="shrink-0" />}
          <span className="truncate">{track.title}</span>
        </div>
        <div className="truncate text-[10px]" style={{ color: 'var(--fg-soft)' }}>
          {track.missing ? 'File missing' : (track.artist ?? track.fileName)}
        </div>
      </button>

      <button
        type="button"
        onClick={() => void remove(track.id)}
        className="icon-btn touch-actions touch-icon-btn h-6 w-6 opacity-0 transition-opacity group-hover:opacity-100 hover:!text-[var(--danger)]"
        aria-label="Remove track"
      >
        <Trash2 size={12} />
      </button>
    </li>
  );
}

export function PlaylistPanel() {
  const tracks = useMusicStore((s) => s.tracks);
  const currentId = useMusicStore((s) => s.currentId);
  const playing = useMusicStore((s) => s.playing);
  const busy = useMusicStore((s) => s.busy);
  const importTracks = useMusicStore((s) => s.importTracks);
  const reorder = useMusicStore((s) => s.reorder);
  const clear = useMusicStore((s) => s.clear);
  const setPanel = useUiStore((s) => s.setPanel);

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const onDragEnd = (e: DragEndEvent) => {
    if (e.over && e.active.id !== e.over.id) void reorder(String(e.active.id), String(e.over.id));
  };

  return (
    <div
      className="modal-overlay fixed inset-0 z-40 flex flex-col justify-end bg-black/35"
      onClick={() => setPanel('none')}
    >
      <div
        className="glass-strong animate-fade-in flex max-h-full flex-col rounded-2xl p-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Playlist"
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-[14px] font-semibold" style={{ color: 'var(--fg)' }}>
              Playlist
            </h2>
            <p className="text-[11px]" style={{ color: 'var(--fg-soft)' }}>
              Local audio files · {tracks.length} {tracks.length === 1 ? 'track' : 'tracks'}
            </p>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={busy}
              onClick={() => void importTracks()}
              className="flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium text-white disabled:opacity-50"
              style={{ background: 'var(--accent)' }}
            >
              <Plus size={12} />
              <span>Add</span>
            </button>
            <button
              type="button"
              onClick={() => setPanel('none')}
              className="icon-btn h-7 w-7"
              aria-label="Close playlist"
            >
              <X size={15} />
            </button>
          </div>
        </div>

        <div className="thin-scroll min-h-[120px] flex-1 overflow-y-auto">
          {tracks.length === 0 ? (
            <p className="py-8 text-center text-[12px]" style={{ color: 'var(--fg-soft)' }}>
              No tracks imported yet. Supports MP3, WAV, OGG, FLAC, M4A, AAC, Opus, and WebM.
            </p>
          ) : (
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
              <SortableContext items={tracks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
                <ul className="flex flex-col gap-0.5">
                  {tracks.map((t) => (
                    <SortableTrackRow key={t.id} track={t} active={t.id === currentId} playing={playing} />
                  ))}
                </ul>
              </SortableContext>
            </DndContext>
          )}
        </div>

        {tracks.length > 0 && (
          <div className="mt-2 flex justify-end border-t pt-2" style={{ borderColor: 'var(--border)' }}>
            <button
              type="button"
              onClick={() => void clear()}
              className="cursor-pointer text-[11px] transition hover:underline"
              style={{ color: 'var(--danger)' }}
            >
              Clear playlist
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
