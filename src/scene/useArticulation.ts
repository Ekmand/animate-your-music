import { useRef } from 'react'

export interface Articulation {
  /** 0 = rest, 1 = at contact — spring-smoothed */
  strike: number
  /** Sharp impact flash, 1 at hit then decays */
  pulse: number
  /** Smoothed sustain for vibrating / glowing parts */
  sustain: number
  /** Raw drive level */
  level: number
}

export interface ArticulationOptions {
  /** Rising-edge sensitivity */
  threshold?: number
  /** Minimum seconds between discrete hits */
  cooldown?: number
  /** Percussive snaps to contact; sustained follows level */
  mode?: 'percussive' | 'sustained'
}

/**
 * Stable wind-up → hit → rebound via spring.
 * Uses cooldown + relative rising edges (works on compressed mixes
 * where levels rarely fall to silence — e.g. Pompeii MMXXIII).
 */
export function useArticulation(options: ArticulationOptions = {}) {
  const threshold = options.threshold ?? 0.06
  const cooldown = options.cooldown ?? 0.12
  const mode = options.mode ?? 'percussive'

  const state = useRef({
    prev: 0,
    smooth: 0,
    pulse: 0,
    strike: 0,
    vel: 0,
    cool: 0,
    recentPeak: 0,
  })

  return (level: number, dt: number): Articulation => {
    const s = state.current
    const dtClamped = Math.min(0.05, Math.max(0.001, dt))
    const clamped = Math.min(1, Math.max(0, level))

    const attackRate = clamped > s.smooth ? 12 : 4
    s.smooth += (clamped - s.smooth) * (1 - Math.exp(-dtClamped * attackRate))

    const rising = clamped - s.prev
    s.prev += (clamped - s.prev) * (1 - Math.exp(-dtClamped * 16))
    s.cool = Math.max(0, s.cool - dtClamped)

    s.recentPeak = Math.max(s.recentPeak * Math.exp(-dtClamped * 1.8), clamped)

    // Hit on a clear rise after cooldown — no “must return to silence” gate
    const relativeRise = rising > threshold || (rising > threshold * 0.45 && clamped > s.recentPeak * 0.55)
    if (s.cool <= 0 && relativeRise && clamped > 0.12) {
      s.pulse = 1
      s.cool = cooldown
      s.recentPeak = clamped
    }

    s.pulse = Math.max(0, s.pulse - dtClamped * 3.2)

    let target = 0
    if (mode === 'percussive') {
      target = s.pulse > 0.15 ? 1 : 0
    } else {
      // Sustained instruments always breathe with the mix
      target = Math.max(s.smooth, clamped * 0.85)
      if (s.pulse > 0.35) target = Math.max(target, 0.92)
    }

    const stiffness = mode === 'percussive' ? 100 : 32
    const damping = mode === 'percussive' ? 15 : 10
    const accel = (target - s.strike) * stiffness - s.vel * damping
    s.vel += accel * dtClamped
    s.strike += s.vel * dtClamped
    s.strike = Math.min(1.05, Math.max(-0.02, s.strike))

    return {
      strike: Math.min(1, Math.max(0, s.strike)),
      pulse: s.pulse,
      sustain: Math.max(s.smooth, mode === 'sustained' ? clamped * 0.5 : s.smooth),
      level: clamped,
    }
  }
}
