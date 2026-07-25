import type { QualityPreset, VisualMode } from '../types/audio'

interface Props {
  fileName: string | null
  playing: boolean
  currentTime: number
  duration: number
  mode: VisualMode
  quality: QualityPreset
  smartProgress: number
  smartReady: boolean
  bpm: number
  cameraRigLabel: string
  focusLabel: string
  onTogglePlay: () => void
  onMode: (m: VisualMode) => void
  onQuality: (q: QualityPreset) => void
  onSeek: (ratio: number) => void
  onNewFile: (file: File) => void
  onFocusPrev: () => void
  onFocusNext: () => void
  onCycleCamera: () => void
}

function fmt(t: number): string {
  if (!Number.isFinite(t)) return '0:00'
  const m = Math.floor(t / 60)
  const s = Math.floor(t % 60)
  return `${m}:${s.toString().padStart(2, '0')}`
}

export function PlayerUI({
  fileName,
  playing,
  currentTime,
  duration,
  mode,
  quality,
  smartProgress,
  smartReady,
  bpm,
  cameraRigLabel,
  focusLabel,
  onTogglePlay,
  onMode,
  onQuality,
  onSeek,
  onNewFile,
  onFocusPrev,
  onFocusNext,
  onCycleCamera,
}: Props) {
  const ratio = duration > 0 ? Math.min(1, currentTime / duration) : 0

  return (
    <div className="player-ui">
      <div className="player-top">
        <div className="track-meta">
          <span className="brand-mini">Animate Your Music</span>
          <strong className="track-name">{fileName ?? 'Untitled'}</strong>
          <span className="meta-bits">
            ~{bpm} BPM
            {smartReady
              ? ' · Stems isolated'
              : smartProgress > 0
                ? ` · Isolating stems ${Math.round(smartProgress * 100)}%`
                : ' · Fast path'}
          </span>
        </div>
        <label className="ghost-btn">
          New song
          <input
            type="file"
            accept="audio/*,.mp3,.wav,.ogg,.m4a,.aac,.flac"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) onNewFile(f)
            }}
          />
        </label>
      </div>

      <div className="transport">
        <button
          type="button"
          className="play-btn"
          onClick={onTogglePlay}
          aria-label={playing ? 'Pause' : 'Play'}
        >
          {playing ? 'Pause' : 'Play'}
        </button>
        <input
          className="scrub"
          type="range"
          min={0}
          max={1000}
          value={Math.round(ratio * 1000)}
          onChange={(e) => onSeek(Number(e.target.value) / 1000)}
        />
        <span className="time">
          {fmt(currentTime)} / {fmt(duration)}
        </span>
      </div>

      <div className="camera-bar">
        <div className="camera-status">
          <span>
            Camera <strong>{cameraRigLabel}</strong>
          </span>
          <span className="sep">·</span>
          <span>
            Focus <strong>{focusLabel}</strong>
          </span>
        </div>
        <div className="camera-btns">
          <button type="button" onClick={onFocusPrev} title="Previous focus (J)">
            J ←
          </button>
          <button type="button" onClick={onFocusNext} title="Next focus (K)">
            → K
          </button>
          <button type="button" onClick={onCycleCamera} title="Cycle camera (G)">
            G · {cameraRigLabel}
          </button>
        </div>
      </div>

      <div className="controls-row">
        <div className="seg" role="group" aria-label="Visual mode">
          {(
            [
              ['band', '3D Band'],
              ['stage', 'Stage'],
              ['visualizer', 'Visualizer'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={mode === id ? 'is-active' : ''}
              onClick={() => onMode(id)}
            >
              {label}
            </button>
          ))}
        </div>
        <label className="quality">
          Quality
          <select
            value={quality}
            onChange={(e) => onQuality(e.target.value as QualityPreset)}
          >
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
        </label>
      </div>
      <p className="hotkeys-hint">
        Hotkeys: <kbd>J</kbd>/<kbd>K</kbd> focus group or instrument · <kbd>G</kbd> Wide →
        Close-up → Smart
      </p>
    </div>
  )
}
