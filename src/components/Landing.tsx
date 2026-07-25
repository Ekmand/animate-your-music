interface Props {
  onFile: (file: File) => void
  onDemo: () => void
  busy: boolean
  error: string | null
}

export function Landing({ onFile, onDemo, busy, error }: Props) {
  return (
    <section className="landing">
      <div className="landing-atmosphere" aria-hidden />
      <div className="landing-content">
        <p className="brand">Animate Your Music</p>
        <h1>A mechanical band that learns your song</h1>
        <p className="lede">
          Upload a track. Watch stylized instruments strike, pluck, and soar while the
          camera prowls the stage — generated in your browser, unique to that file.
        </p>
        <div className="cta-row">
          <label className={`upload-btn ${busy ? 'is-busy' : ''}`}>
            <input
              type="file"
              accept="audio/*,.mp3,.wav,.ogg,.m4a,.aac,.flac"
              disabled={busy}
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) onFile(f)
              }}
            />
            {busy ? 'Decoding…' : 'Upload a song'}
          </label>
          <button
            type="button"
            className="demo-btn"
            disabled={busy}
            onClick={onDemo}
          >
            Demo: Pompeii MMXXIII
          </button>
        </div>
        {error && <p className="error">{error}</p>}
        <p className="hint">
          Demo: Pompeii MMXXIII. After upload, a local stem pass (HPSS) assigns drums,
          bass, and melodic parts so machines mostly move with their own layer —
          all in your browser.
        </p>
      </div>
    </section>
  )
}
