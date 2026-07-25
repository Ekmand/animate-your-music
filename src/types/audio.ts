export type VisualMode = 'band' | 'stage' | 'visualizer'

export type QualityPreset = 'high' | 'medium' | 'low'

/** Wide stage / close on focus / auto director */
export type CameraRigMode = 'wide' | 'close' | 'smart'

export type InstrumentGroup = 'percussion' | 'brass' | 'keys' | 'strings' | 'bass'

export type InstrumentId =
  | 'kick'
  | 'snare'
  | 'timpani'
  | 'bass'
  | 'brass'
  | 'keys'
  | 'strings'
  | 'pad'

export type AudioChannel = Exclude<
  keyof SmartTracks,
  'onsets' | 'tempoBpm' | 'sampleRateHz'
>

export interface BandLevels {
  bass: number
  mid: number
  high: number
  energy: number
}

export interface LiveAudioFrame {
  time: number
  bands: BandLevels
  beat: boolean
  beatStrength: number
}

export interface SmartTracks {
  /** Normalized 0–1 envelopes sampled at ~50 Hz */
  kick: Float32Array
  snare: Float32Array
  timpani: Float32Array
  bass: Float32Array
  brass: Float32Array
  keys: Float32Array
  strings: Float32Array
  pad: Float32Array
  onsets: Float32Array
  tempoBpm: number
  sampleRateHz: number
}

export interface SongProfile {
  seed: number
  duration: number
  sampleRate: number
  fileName: string
  avgBass: number
  avgMid: number
  avgHigh: number
  peakEnergy: number
  estimatedBpm: number
  smart: SmartTracks | null
  smartReady: boolean
}

export interface InstrumentMapping {
  id: InstrumentId
  channel: AudioChannel
  group: InstrumentGroup
  position: [number, number, number]
  scale: number
  hue: number
  active: boolean
}

export type FocusTarget =
  | {
      kind: 'group'
      group: InstrumentGroup
      label: string
      ids: InstrumentId[]
    }
  | {
      kind: 'instrument'
      label: string
      id: InstrumentId
      index: number
    }

export interface StageLayout {
  seed: number
  palette: {
    bgTop: string
    bgBottom: string
    accent: string
    wood: string
    metal: string
    felt: string
  }
  instruments: InstrumentMapping[]
  focusTargets: FocusTarget[]
  floorPattern: number
}

export interface CameraControlState {
  rig: CameraRigMode
  focusIndex: number
}
