/// <reference lib="webworker" />

import type { SmartTracks } from '../types/audio'

export interface SmartAnalyseRequest {
  type: 'analyse'
  samples: Float32Array
  sampleRate: number
}

export interface SmartAnalyseProgress {
  type: 'progress'
  progress: number
}

export interface SmartAnalyseResult {
  type: 'result'
  smart: SmartTracks
}

export interface SmartAnalyseError {
  type: 'error'
  message: string
}

type OutMsg = SmartAnalyseProgress | SmartAnalyseResult | SmartAnalyseError

const OUT_HZ = 25 // envelopes @ 25 Hz — enough for animation, much faster HPSS
const FFT_N = 512
const HALF = FFT_N / 2

self.onmessage = (ev: MessageEvent<SmartAnalyseRequest>) => {
  const msg = ev.data
  if (msg.type !== 'analyse') return
  try {
    const smart = analyseStems(msg.samples, msg.sampleRate, (p) => {
      post({ type: 'progress', progress: p })
    })
    post({ type: 'result', smart })
  } catch (e) {
    post({
      type: 'error',
      message: e instanceof Error ? e.message : 'Stem analysis failed',
    })
  }
}

function post(msg: OutMsg): void {
  ;(self as DedicatedWorkerGlobalScope).postMessage(msg)
}

/**
 * Client-side “stem” isolation (no server):
 * 1) STFT magnitude spectrogram
 * 2) Harmonic–Percussive Source Separation (median-filter HPSS)
 * 3) Soft masks → drums / bass / other
 * 4) Frequency splits + competitive gates → instrument envelopes
 *
 * Not Demucs-perfect, but stops brass/strings from riding the kick, etc.
 */
function analyseStems(
  samples: Float32Array,
  sampleRate: number,
  onProgress: (p: number) => void,
): SmartTracks {
  const hop = Math.max(1, Math.floor(sampleRate / OUT_HZ))
  const nFrames = Math.max(1, Math.floor((samples.length - FFT_N) / hop))

  // Spectrogram: frames × bins (row-major)
  const spec = new Float32Array(nFrames * HALF)
  const fluxSeries: number[] = []
  let prev: Float32Array | null = null

  for (let f = 0; f < nFrames; f++) {
    if (f % 24 === 0) onProgress(f / nFrames * 0.45)
    const frame = samples.subarray(f * hop, f * hop + FFT_N)
    const mag = rfftMagnitudes(frame)
    spec.set(mag, f * HALF)

    let flux = 0
    if (prev) {
      for (let i = 0; i < HALF; i++) {
        const d = mag[i]! - prev[i]!
        if (d > 0) flux += d
      }
    }
    prev = mag
    fluxSeries.push(flux)
  }

  onProgress(0.5)

  // HPSS soft masks (compact windows keep multi-minute songs workable)
  const { harm, perc } = hpss(spec, nFrames, HALF, 9, 9)
  onProgress(0.72)

  const binHz = sampleRate / FFT_N

  const kick = new Float32Array(nFrames)
  const snare = new Float32Array(nFrames)
  const timpani = new Float32Array(nFrames)
  const bass = new Float32Array(nFrames)
  const brass = new Float32Array(nFrames)
  const keys = new Float32Array(nFrames)
  const strings = new Float32Array(nFrames)
  const pad = new Float32Array(nFrames)
  const onsets = new Float32Array(nFrames)

  // Normalize flux for onset gating
  let fluxMax = 1e-6
  for (const v of fluxSeries) fluxMax = Math.max(fluxMax, v)
  for (let f = 0; f < nFrames; f++) onsets[f] = fluxSeries[f]! / fluxMax

  for (let f = 0; f < nFrames; f++) {
    if (f % 48 === 0) onProgress(0.72 + (f / nFrames) * 0.2)
    const base = f * HALF

    // Percussive stem energy by band
    const percSub = bandSum(perc, base, binHz, 30, 100)
    const percBass = bandSum(perc, base, binHz, 40, 160)
    const percTom = bandSum(perc, base, binHz, 80, 300)
    const percMid = bandSum(perc, base, binHz, 300, 2500)
    const percHigh = bandSum(perc, base, binHz, 2500, 9000)
    const percAll = percSub + percBass + percTom + percMid + percHigh + 1e-6

    // Harmonic stem energy by band
    const harmBass = bandSum(harm, base, binHz, 40, 180)
    const harmLowMid = bandSum(harm, base, binHz, 150, 450)
    const harmMid = bandSum(harm, base, binHz, 400, 1800)
    const harmPresence = bandSum(harm, base, binHz, 800, 3200)
    const harmHigh = bandSum(harm, base, binHz, 2500, 7000)
    const harmAll = harmBass + harmLowMid + harmMid + harmPresence + harmHigh + 1e-6

    const onset = onsets[f]!

    // --- Drums from percussive stem only ---
    // Relative within perc so a loud pad doesn't fake a snare
    kick[f] = (percSub * 1.2 + percBass) / percAll
    kick[f]! *= softGate(onset, 0.08) * (0.35 + onset * 0.65)

    snare[f] = (percHigh * 1.4 + percMid * 0.45) / percAll
    snare[f]! *= softGate(onset, 0.1) * (0.3 + onset * 0.7)

    timpani[f] = (percTom * 1.5 + percSub * 0.8) / percAll
    // Allow sustained rolls (less onset-locked than kick)
    timpani[f]! *= softGate(percTom / (percAll * 0.2 + 1e-6), 0.12) * (0.45 + onset * 0.55)

    // --- Bass from harmonic low, suppressed when drums dominate that band ---
    const drumLow = (percSub + percBass) / percAll
    bass[f] = (harmBass * 1.3 + harmLowMid * 0.35) / harmAll
    bass[f]! *= 1 - clamp01(drumLow * 0.75)
    bass[f]! *= softGate(bass[f]!, 0.1)

    // --- Melodic “other” from harmonic stem ---
    let brassRaw = (harmPresence * 1.4 + harmMid * 0.5 + harmHigh * 0.25) / harmAll
    let keysRaw = (harmMid * 1.1 + harmPresence * 0.7 + harmHigh * 0.45) / harmAll
    let stringsRaw = (harmLowMid * 1.0 + harmMid * 1.15) / harmAll
    let padRaw = (harmMid * 0.7 + harmLowMid * 0.6 + harmPresence * 0.35) / harmAll

    // Competitive soft-max among melodic parts — winner keeps energy, losers fade
    ;[brassRaw, keysRaw, stringsRaw, padRaw] = compete(
      [brassRaw, keysRaw, stringsRaw, padRaw],
      1.65,
    )

    brass[f] = softGate(brassRaw, 0.12)
    keys[f] = softGate(keysRaw, 0.11)
    strings[f] = softGate(stringsRaw, 0.1)
    pad[f] = softGate(padRaw, 0.14)

    // Kill melodic bleed during strong drum-only hits
    const drumHit = Math.max(kick[f]!, snare[f]!) * onset
    if (drumHit > 0.55) {
      brass[f]! *= 0.35
      keys[f]! *= 0.4
      strings[f]! *= 0.45
      pad[f]! *= 0.4
    }
  }

  // Light temporal smoothing (keep attacks sharper on drums)
  smoothInPlace(kick, 1)
  smoothInPlace(snare, 0)
  smoothInPlace(timpani, 1)
  smoothInPlace(bass, 2)
  smoothInPlace(brass, 2)
  smoothInPlace(keys, 1)
  smoothInPlace(strings, 3)
  smoothInPlace(pad, 4)

  // Noise floor gate after smooth
  gateFloor(kick, 0.08)
  gateFloor(snare, 0.09)
  gateFloor(timpani, 0.08)
  gateFloor(bass, 0.07)
  gateFloor(brass, 0.1)
  gateFloor(keys, 0.09)
  gateFloor(strings, 0.08)
  gateFloor(pad, 0.11)

  normalizePeak(kick)
  normalizePeak(snare)
  normalizePeak(timpani)
  normalizePeak(bass)
  normalizePeak(brass)
  normalizePeak(keys)
  normalizePeak(strings)
  normalizePeak(pad)
  normalizePeak(onsets)

  // Re-apply soft silence: peak-norm can lift noise — carve near-zero again
  gateFloor(kick, 0.06)
  gateFloor(snare, 0.07)
  gateFloor(timpani, 0.06)
  gateFloor(bass, 0.05)
  gateFloor(brass, 0.08)
  gateFloor(keys, 0.07)
  gateFloor(strings, 0.06)
  gateFloor(pad, 0.09)

  const tempoBpm = estimateTempo(fluxSeries, OUT_HZ)
  onProgress(1)

  return {
    kick,
    snare,
    timpani,
    bass,
    brass,
    keys,
    strings,
    pad,
    onsets,
    tempoBpm,
    sampleRateHz: OUT_HZ,
  }
}

/** Fitzgerald-style median-filter HPSS → harmonic & percussive spectrograms. */
function hpss(
  spec: Float32Array,
  nFrames: number,
  nBins: number,
  timeWin: number,
  freqWin: number,
): { harm: Float32Array; perc: Float32Array } {
  const harm = new Float32Array(spec.length)
  const perc = new Float32Array(spec.length)
  const tHalf = (timeWin - 1) >> 1
  const fHalf = (freqWin - 1) >> 1
  const tBuf: number[] = []
  const fBuf: number[] = []

  for (let f = 0; f < nFrames; f++) {
    for (let b = 0; b < nBins; b++) {
      const idx = f * nBins + b
      const orig = spec[idx]!

      // Median along time → harmonic
      tBuf.length = 0
      for (let t = f - tHalf; t <= f + tHalf; t++) {
        if (t >= 0 && t < nFrames) tBuf.push(spec[t * nBins + b]!)
      }
      const h = median(tBuf)

      // Median along frequency → percussive
      fBuf.length = 0
      for (let k = b - fHalf; k <= b + fHalf; k++) {
        if (k >= 0 && k < nBins) fBuf.push(spec[f * nBins + k]!)
      }
      const p = median(fBuf)

      const sum = h + p + 1e-8
      harm[idx] = orig * (h / sum)
      perc[idx] = orig * (p / sum)
    }
  }
  return { harm, perc }
}

function bandSum(
  spec: Float32Array,
  frameBase: number,
  binHz: number,
  f0: number,
  f1: number,
): number {
  const i0 = Math.max(0, Math.floor(f0 / binHz))
  const i1 = Math.min(HALF - 1, Math.ceil(f1 / binHz))
  let sum = 0
  for (let i = i0; i <= i1; i++) sum += spec[frameBase + i]!
  return sum
}

/** Soft competition — amplify relative winners, suppress losers. */
function compete(values: number[], power: number): number[] {
  const max = Math.max(...values, 1e-6)
  return values.map((v) => {
    const r = v / max
    return v * Math.pow(r, power - 1)
  })
}

function softGate(v: number, floor: number): number {
  if (v <= floor) return 0
  return clamp01((v - floor) / (1 - floor))
}

function gateFloor(data: Float32Array, floor: number): void {
  for (let i = 0; i < data.length; i++) {
    if (data[i]! < floor) data[i] = 0
    else data[i] = (data[i]! - floor) / (1 - floor)
  }
}

function median(values: number[]): number {
  if (!values.length) return 0
  // Small fixed windows — insertion sort beats Array.sort overhead
  for (let i = 1; i < values.length; i++) {
    const x = values[i]!
    let j = i - 1
    while (j >= 0 && values[j]! > x) {
      values[j + 1] = values[j]!
      j--
    }
    values[j + 1] = x
  }
  const m = values.length >> 1
  return values.length % 2 ? values[m]! : 0.5 * (values[m - 1]! + values[m]!)
}

function rfftMagnitudes(frame: Float32Array): Float32Array {
  const re = new Float32Array(FFT_N)
  const im = new Float32Array(FFT_N)
  const n = Math.min(frame.length, FFT_N)
  for (let i = 0; i < n; i++) {
    const w = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (FFT_N - 1)))
    re[i] = frame[i]! * w
  }
  fftInPlace(re, im)
  const mag = new Float32Array(HALF)
  for (let i = 0; i < HALF; i++) mag[i] = Math.hypot(re[i]!, im[i]!)
  return mag
}

function fftInPlace(re: Float32Array, im: Float32Array): void {
  const n = re.length
  let j = 0
  for (let i = 0; i < n - 1; i++) {
    if (i < j) {
      ;[re[i], re[j]] = [re[j]!, re[i]!]
      ;[im[i], im[j]] = [im[j]!, im[i]!]
    }
    let k = n >> 1
    while (k <= j) {
      j -= k
      k >>= 1
    }
    j += k
  }
  for (let size = 2; size <= n; size <<= 1) {
    const half = size >> 1
    const tableStep = (Math.PI * 2) / size
    for (let i = 0; i < n; i += size) {
      for (let k = 0; k < half; k++) {
        const angle = tableStep * k
        const wr = Math.cos(angle)
        const wi = -Math.sin(angle)
        const evenRe = re[i + k]!
        const evenIm = im[i + k]!
        const oddRe = re[i + k + half]!
        const oddIm = im[i + k + half]!
        const tr = wr * oddRe - wi * oddIm
        const ti = wr * oddIm + wi * oddRe
        re[i + k] = evenRe + tr
        im[i + k] = evenIm + ti
        re[i + k + half] = evenRe - tr
        im[i + k + half] = evenIm - ti
      }
    }
  }
}

function smoothInPlace(data: Float32Array, radius: number): void {
  if (radius <= 0) return
  const copy = data.slice()
  for (let i = 0; i < data.length; i++) {
    let sum = 0
    let n = 0
    for (let k = -radius; k <= radius; k++) {
      const j = i + k
      if (j >= 0 && j < copy.length) {
        sum += copy[j]!
        n++
      }
    }
    data[i] = sum / n
  }
}

function normalizePeak(data: Float32Array): void {
  let peak = 0
  for (let i = 0; i < data.length; i++) peak = Math.max(peak, data[i]!)
  if (peak <= 1e-6) return
  const inv = 1 / peak
  for (let i = 0; i < data.length; i++) data[i] = data[i]! * inv
}

function estimateTempo(flux: number[], hz: number): number {
  if (flux.length < 64) return 120
  let mean = 0
  for (const v of flux) mean += v
  mean /= flux.length
  const norm = flux.map((v) => v - mean)
  const minLag = Math.floor((60 / 180) * hz)
  const maxLag = Math.floor((60 / 70) * hz)
  let bestLag = minLag
  let best = -Infinity
  for (let lag = minLag; lag <= maxLag; lag++) {
    let score = 0
    const limit = Math.min(norm.length - lag, hz * 20)
    for (let i = 0; i < limit; i++) score += norm[i]! * norm[i + lag]!
    if (score > best) {
      best = score
      bestLag = lag
    }
  }
  let bpm = (60 * hz) / bestLag
  while (bpm < 90) bpm *= 2
  while (bpm > 160) bpm /= 2
  return Math.round(bpm)
}

function clamp01(v: number): number {
  return Math.min(1, Math.max(0, v))
}
