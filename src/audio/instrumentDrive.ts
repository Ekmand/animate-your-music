import type { AudioChannel, InstrumentId, SongProfile } from '../types/audio'
import { sampleChannel } from '../lib/mapper'

export interface DriveBands {
  bass: number
  mid: number
  high: number
  energy: number
}

/** Live fallback only — used before stem analysis finishes. */
const LIVE_GAIN: Record<InstrumentId, (b: DriveBands, beat: number) => number> = {
  kick: (b, beat) => b.bass * 1.6 + beat * 0.55,
  snare: (b, beat) => b.high * 1.5 + beat * 0.6,
  timpani: (b, beat) => b.bass * 1.4 + b.mid * 0.35 + beat * 0.55,
  bass: (b) => b.bass * 1.3 + b.mid * 0.25,
  brass: (b, beat) => b.mid * 1.2 + b.high * 0.35 + beat * 0.1,
  keys: (b, beat) => b.mid * 1.05 + b.high * 0.5 + beat * 0.15,
  strings: (b) => b.mid * 1.0 + b.energy * 0.25,
  pad: (b) => b.energy * 0.55 + b.mid * 0.4,
}

export function isPompeiiDemo(fileName: string | null | undefined): boolean {
  if (!fileName) return false
  const n = fileName.toLowerCase()
  return (
    n.includes('pompeii') ||
    n.includes('mmxxiii') ||
    (n.includes('hans zimmer') && n.includes('bastille'))
  )
}

function clamp01(v: number): number {
  return Math.min(1, Math.max(0, v))
}

function channelFor(id: InstrumentId): AudioChannel {
  return id
}

/**
 * Prefer isolated stem envelopes once smart analysis is ready.
 * Live FFT is only a temporary fallback (and lightly mixed) so instruments
 * don't fire on unrelated parts of the mix.
 */
export function driveInstrumentLevel(
  id: InstrumentId,
  bands: DriveBands,
  beatStrength: number,
  profile: SongProfile,
  time: number,
): number {
  const live = clamp01(LIVE_GAIN[id](bands, beatStrength))

  if (!profile.smartReady || !profile.smart) {
    // Pre-stem: modest isolation via relative band dominance
    return clamp01(live * relativeLiveGate(id, bands, beatStrength))
  }

  // Stem-primary: smart envelopes are HPSS-isolated channels
  return sampleChannel(profile, channelFor(id), time, live)
}

/** Cheap pre-stem gate so kick doesn't equal “any bass energy”. */
function relativeLiveGate(
  id: InstrumentId,
  b: DriveBands,
  beat: number,
): number {
  const sum = b.bass + b.mid + b.high + 1e-6
  switch (id) {
    case 'kick':
    case 'timpani':
      return soft((b.bass / sum) * (0.5 + beat), 0.2)
    case 'snare':
      return soft((b.high / sum) * (0.5 + beat), 0.22)
    case 'bass':
      return soft(b.bass / sum, 0.18)
    case 'brass':
      return soft((b.mid * 0.7 + b.high * 0.3) / sum, 0.2)
    case 'keys':
      return soft((b.mid * 0.55 + b.high * 0.45) / sum, 0.2)
    case 'strings':
      return soft(b.mid / sum, 0.18)
    case 'pad':
      return soft(b.energy, 0.25)
  }
}

function soft(v: number, floor: number): number {
  if (v <= floor) return 0.15 // tiny residual before stems land
  return 0.15 + 0.85 * clamp01((v - floor) / (1 - floor))
}
