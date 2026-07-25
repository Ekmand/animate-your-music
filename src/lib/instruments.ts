import type { AudioChannel, InstrumentGroup, InstrumentId } from '../types/audio'

export const INSTRUMENT_META: Record<
  InstrumentId,
  { label: string; group: InstrumentGroup; channel: AudioChannel }
> = {
  kick: { label: 'Kick', group: 'percussion', channel: 'kick' },
  snare: { label: 'Snare', group: 'percussion', channel: 'snare' },
  timpani: { label: 'Timpani', group: 'percussion', channel: 'timpani' },
  bass: { label: 'Bass', group: 'bass', channel: 'bass' },
  brass: { label: 'Brass', group: 'brass', channel: 'brass' },
  keys: { label: 'Keys / Piano', group: 'keys', channel: 'keys' },
  strings: { label: 'Strings', group: 'strings', channel: 'strings' },
  pad: { label: 'Pad', group: 'strings', channel: 'pad' },
}

export const GROUP_LABELS: Record<InstrumentGroup, string> = {
  percussion: 'Percussion',
  brass: 'Brass',
  keys: 'Keys / Piano',
  strings: 'Strings',
  bass: 'Bass',
}

/**
 * Pipe Dream–style hall layout: clear corridors, left percussion rack,
 * center bass/keys track, right brass/strings — plenty of air between machines.
 * Coordinates are world X / Z (Y is always floor).
 */
export const STAGE_SLOTS: Record<
  InstrumentId,
  { x: number; z: number; y?: number }
> = {
  // Left percussion corridor
  kick: { x: -7.5, z: 1.5 },
  snare: { x: -5.2, z: 3.2 },
  timpani: { x: -8.2, z: -3.5 },
  // Center spine
  bass: { x: -0.8, z: 0.5 },
  keys: { x: 1.2, z: 3.5 },
  // Right melodic / brass racks (deeper into the hall)
  brass: { x: 7.8, z: -1.5 },
  strings: { x: 6.5, z: -6.5 },
  pad: { x: 0.5, z: -9.5 },
}

export const CAMERA_RIG_LABELS = {
  wide: 'Wide',
  close: 'Close-up',
  smart: 'Smart',
} as const

/** Animusic Pipe Dream–inspired materials (copper, wood, violet air). */
export const ANIMUSIC_PALETTE = {
  bgTop: '#2a1840',
  bgBottom: '#120c1c',
  accent: '#c4894a',
  wood: '#4a3424',
  metal: '#b8956a',
  felt: '#3a2a48',
  copper: '#b87333',
  chrome: '#c8c2b8',
  pipe: '#9a7a55',
} as const
