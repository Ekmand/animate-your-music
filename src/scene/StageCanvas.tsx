import { Canvas } from '@react-three/fiber'
import { Suspense } from 'react'
import { AudioReactiveContext, type AudioReactiveState } from './AudioReactiveContext'
import { CameraDirector } from './CameraDirector'
import { BandMode } from './modes/BandMode'
import { StageMode } from './modes/StageMode'
import { VisualizerMode } from './modes/VisualizerMode'

interface Props {
  state: AudioReactiveState
}

export function StageCanvas({ state }: Props) {
  const dpr =
    state.quality === 'high' ? ([1, 2] as [number, number]) : state.quality === 'medium' ? ([1, 1.5] as [number, number]) : ([1, 1] as [number, number])

  return (
    <AudioReactiveContext.Provider value={state}>
      <Canvas
        className="stage-canvas"
        dpr={dpr}
        camera={{ position: [0, 4.5, 16], fov: 48, near: 0.1, far: 120 }}
        gl={{ antialias: state.quality !== 'low', powerPreference: 'high-performance' }}
        shadows={state.quality !== 'low'}
      >
        <Suspense fallback={null}>
          {state.mode === 'band' && <BandMode />}
          {state.mode === 'stage' && <StageMode />}
          {state.mode === 'visualizer' && <VisualizerMode />}
          <CameraDirector />
        </Suspense>
      </Canvas>
    </AudioReactiveContext.Provider>
  )
}
