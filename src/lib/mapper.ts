import { createRng, mixSeed } from './rng'
import {
  ANIMUSIC_PALETTE,
  GROUP_LABELS,
  INSTRUMENT_META,
  STAGE_SLOTS,
} from './instruments'
import { isPompeiiDemo } from '../audio/instrumentDrive'
import type {
  AudioChannel,
  FocusTarget,
  InstrumentGroup,
  InstrumentId,
  InstrumentMapping,
  SongProfile,
  StageLayout,
  VisualMode,
} from '../types/audio'

/** Full cinematic band — used for Pompeii MMXXIII and orchestral hybrids. */
export const FULL_BAND_LINEUP: InstrumentId[] = [
  'kick',
  'snare',
  'timpani',
  'bass',
  'brass',
  'keys',
  'strings',
]

const EDM_LINEUP: InstrumentId[] = [
  'kick',
  'snare',
  'bass',
  'brass',
  'keys',
  'strings',
  'timpani',
]

function hsl(h: number, s: number, l: number): string {
  return `hsl(${h % 360} ${s}% ${l}%)`
}

/** @deprecated Prefer driveInstrumentLevel — kept for camera scoring. */
export function liveLevelFor(
  id: InstrumentId,
  bands: { bass: number; mid: number; high: number; energy: number },
  beatStrength: number,
): number {
  const floor = bands.energy * 0.2
  switch (id) {
    case 'kick':
      return Math.min(1, bands.bass * 1.7 + beatStrength * 0.6 + floor)
    case 'snare':
      return Math.min(1, bands.high * 1.55 + beatStrength * 0.65 + floor)
    case 'timpani':
      return Math.min(1, bands.bass * 1.6 + bands.mid * 0.4 + beatStrength * 0.7 + floor)
    case 'bass':
      return Math.min(1, bands.bass * 1.35 + bands.mid * 0.4 + floor)
    case 'brass':
      return Math.min(1, bands.mid * 1.4 + bands.high * 0.45 + beatStrength * 0.2 + floor)
    case 'keys':
      return Math.min(1, bands.mid * 1.2 + bands.high * 0.6 + beatStrength * 0.25 + floor)
    case 'strings':
      return Math.min(1, bands.mid * 1.2 + bands.energy * 0.45 + floor)
    case 'pad':
      return Math.min(1, bands.mid * 0.7 + bands.energy * 0.55 + floor)
  }
}

function pickLineup(profile: SongProfile, mode: VisualMode, rng: () => number): InstrumentId[] {
  if (mode === 'visualizer') return ['timpani', 'keys', 'brass', 'strings']

  // Pompeii MMXXIII demo — always the full cinematic orchestra
  if (isPompeiiDemo(profile.fileName)) {
    return [...FULL_BAND_LINEUP]
  }

  // Orchestral-leaning: stronger mids, less abrasive highs, or mid tempos
  const orchestralScore =
    profile.avgMid * 1.2 +
    (1 - profile.avgHigh) * 0.5 +
    (profile.estimatedBpm < 115 ? 0.35 : 0) +
    (profile.avgBass > 0.35 ? 0.2 : 0)

  const edmScore = profile.avgHigh * 0.9 + profile.avgBass * 0.7 + (profile.estimatedBpm >= 118 ? 0.4 : 0)

  if (mode === 'band') {
    return orchestralScore >= edmScore ? [...FULL_BAND_LINEUP] : [...EDM_LINEUP]
  }

  // Procedural stage — mix sections
  const pool: InstrumentId[] = [...FULL_BAND_LINEUP, 'pad']
  const count = 5 + Math.floor(rng() * 3)
  const ids: InstrumentId[] = ['timpani', 'brass']
  const used = new Set<InstrumentId>(ids)
  while (ids.length < count) {
    const pick = pool[Math.floor(rng() * pool.length)]!
    if (used.has(pick)) continue
    used.add(pick)
    ids.push(pick)
  }
  return ids
}

function buildFocusTargets(instruments: InstrumentMapping[]): FocusTarget[] {
  const byGroup = new Map<InstrumentGroup, InstrumentId[]>()
  for (const inst of instruments) {
    const list = byGroup.get(inst.group) ?? []
    list.push(inst.id)
    byGroup.set(inst.group, list)
  }

  const groupOrder: InstrumentGroup[] = [
    'percussion',
    'brass',
    'keys',
    'strings',
    'bass',
  ]

  const targets: FocusTarget[] = []
  for (const g of groupOrder) {
    const ids = byGroup.get(g)
    if (!ids?.length) continue
    targets.push({
      kind: 'group',
      group: g,
      label: GROUP_LABELS[g],
      ids: [...ids],
    })
  }

  instruments.forEach((inst, index) => {
    targets.push({
      kind: 'instrument',
      label: INSTRUMENT_META[inst.id].label,
      id: inst.id,
      index,
    })
  })

  return targets
}

export function buildStageLayout(
  profile: SongProfile,
  mode: VisualMode,
): StageLayout {
  const rng = createRng(mixSeed(profile.seed, mode === 'band' ? 1 : mode === 'stage' ? 2 : 3))

  // Pipe Dream base look — slight seed tint so each song still feels unique
  const tint = (rng() - 0.5) * 12
  const palette = {
    bgTop: hsl(268 + tint, 42, 16),
    bgBottom: hsl(270 + tint, 38, 7),
    accent: ANIMUSIC_PALETTE.accent,
    wood: ANIMUSIC_PALETTE.wood,
    metal: ANIMUSIC_PALETTE.metal,
    felt: hsl(275 + tint, 28, 22),
  }

  const ids = pickLineup(profile, mode, rng)
  const spread = mode === 'visualizer' ? 0.75 : mode === 'stage' ? 1.15 : 1
  const instruments: InstrumentMapping[] = ids.map((id, i) => {
    const slot = STAGE_SLOTS[id]
    const jx = mode === 'stage' ? (rng() - 0.5) * 1.2 : (rng() - 0.5) * 0.35
    const jz = mode === 'stage' ? (rng() - 0.5) * 1.2 : (rng() - 0.5) * 0.35
    const meta = INSTRUMENT_META[id]
    // Copper / brass family hues — not rainbow candy
    const hue = 28 + i * 8 + rng() * 10

    return {
      id,
      channel: meta.channel,
      group: meta.group,
      position: [slot.x * spread + jx, slot.y ?? 0, slot.z * spread + jz],
      scale: 1.05 + rng() * 0.08 + (id === 'timpani' || id === 'brass' ? 0.12 : 0),
      hue,
      active: true,
    }
  })

  return {
    seed: profile.seed,
    palette,
    instruments,
    focusTargets: buildFocusTargets(instruments),
    floorPattern: Math.floor(rng() * 4),
  }
}

export function sampleChannel(
  profile: SongProfile,
  channel: AudioChannel,
  time: number,
  liveFallback: number,
): number {
  const smart = profile.smart
  if (!smart || !profile.smartReady) return liveFallback

  const track = smart[channel]
  if (!track || track.length === 0) return liveFallback

  const idx = Math.min(
    track.length - 1,
    Math.max(0, Math.floor(time * smart.sampleRateHz)),
  )
  const a = track[idx] ?? 0
  const b = track[Math.min(track.length - 1, idx + 1)] ?? a
  const frac = time * smart.sampleRateHz - idx
  const smartVal = a + (b - a) * frac

  // Stem-primary once HPSS isolation is ready — tiny live blend for attack feel
  if (smartVal < 0.04) return 0
  return Math.min(1, smartVal * 0.9 + liveFallback * 0.1)
}

export function focusLookPoint(
  layout: StageLayout,
  focusIndex: number,
): { point: [number, number, number]; label: string } {
  const targets = layout.focusTargets
  if (!targets.length) return { point: [0, 1.5, -0.5], label: 'Stage' }

  const idx = ((focusIndex % targets.length) + targets.length) % targets.length
  const target = targets[idx]!

  if (target.kind === 'instrument') {
    const inst = layout.instruments[target.index]
    if (!inst) return { point: [0, 1.5, -0.5], label: target.label }
    return {
      point: [inst.position[0], inst.position[1] + 1.4, inst.position[2]],
      label: target.label,
    }
  }

  const members = layout.instruments.filter((i) => target.ids.includes(i.id))
  if (!members.length) return { point: [0, 1.5, -0.5], label: target.label }
  let x = 0
  let y = 0
  let z = 0
  for (const m of members) {
    x += m.position[0]
    y += m.position[1] + 1.35
    z += m.position[2]
  }
  const n = members.length
  return { point: [x / n, y / n, z / n], label: target.label }
}
