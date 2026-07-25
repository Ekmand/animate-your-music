import { createContext, useContext } from 'react'
import type {
  CameraControlState,
  LiveAudioFrame,
  QualityPreset,
  SongProfile,
  StageLayout,
  VisualMode,
} from '../types/audio'

export interface AudioReactiveState {
  frame: LiveAudioFrame
  profile: SongProfile
  layout: StageLayout
  mode: VisualMode
  quality: QualityPreset
  camera: CameraControlState
}

const defaultFrame: LiveAudioFrame = {
  time: 0,
  bands: { bass: 0, mid: 0, high: 0, energy: 0 },
  beat: false,
  beatStrength: 0,
}

export const AudioReactiveContext = createContext<AudioReactiveState | null>(null)

export function useAudioReactive(): AudioReactiveState {
  const ctx = useContext(AudioReactiveContext)
  if (!ctx) {
    throw new Error('useAudioReactive must be used within AudioReactiveContext')
  }
  return ctx
}

export function useAudioReactiveOptional(): AudioReactiveState | null {
  return useContext(AudioReactiveContext)
}

export { defaultFrame }
