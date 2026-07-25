import { lazy, Suspense } from 'react'
import { Landing } from './components/Landing'
import { PlayerUI } from './components/PlayerUI'
import { useSongSession } from './hooks/useSongSession'

const StageCanvas = lazy(() =>
  import('./scene/StageCanvas').then((m) => ({ default: m.StageCanvas })),
)

export default function App() {
  const session = useSongSession()
  const showStage = session.status === 'ready' && session.profile && session.layout

  return (
    <div className="app">
      {!showStage && (
        <Landing
          onFile={session.loadFile}
          onDemo={() => void session.loadDemo()}
          busy={session.status === 'loading'}
          error={session.error}
        />
      )}

      {showStage && session.layout && session.profile && (
        <>
          <div className="stage-wrap">
            <Suspense fallback={<div className="stage-fallback">Building the stage…</div>}>
              <StageCanvas
                state={{
                  frame: session.frame,
                  profile: session.profile,
                  layout: session.layout,
                  mode: session.mode,
                  quality: session.quality,
                  camera: {
                    rig: session.cameraRig,
                    focusIndex: session.focusIndex,
                  },
                }}
              />
            </Suspense>
          </div>
          <PlayerUI
            fileName={session.fileName}
            playing={session.playing}
            currentTime={session.currentTime}
            duration={session.duration}
            mode={session.mode}
            quality={session.quality}
            smartProgress={session.smartProgress}
            smartReady={session.profile.smartReady}
            bpm={session.profile.estimatedBpm}
            cameraRigLabel={session.cameraRigLabel}
            focusLabel={session.focusLabel}
            onTogglePlay={() => void session.togglePlay()}
            onMode={session.setMode}
            onQuality={session.setQuality}
            onSeek={(r) => void session.seekRatio(r)}
            onNewFile={session.loadFile}
            onFocusPrev={() => session.cycleFocus(-1)}
            onFocusNext={() => session.cycleFocus(1)}
            onCycleCamera={session.cycleCameraRig}
          />
        </>
      )}
    </div>
  )
}
