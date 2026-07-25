import { hashString, mixSeed } from '../lib/rng'
import type { SongProfile } from '../types/audio'

/** Offline-ish fast fingerprint + rough BPM from decoded buffer (main thread, downsampled). */
export function buildFastProfile(
  buffer: AudioBuffer,
  fileName: string,
): SongProfile {
  const mono = mixToMono(buffer)
  const sampleRate = buffer.sampleRate
  const duration = buffer.duration

  // Downsample for analysis (~4kHz effective)
  const step = Math.max(1, Math.floor(sampleRate / 4000))
  const n = Math.floor(mono.length / step)
  let sumBass = 0
  let sumMid = 0
  let sumHigh = 0
  let peak = 0
  let energySum = 0

  // Simple time-domain band proxies via differencing / smoothing
  let prev = 0
  let prevDiff = 0
  const flux: number[] = []

  for (let i = 0; i < n; i++) {
    const s = mono[i * step]!
    const abs = Math.abs(s)
    peak = Math.max(peak, abs)
    energySum += abs

    const diff = s - prev
    const highish = Math.abs(diff)
    const midish = Math.abs(s * 0.5 + diff * 0.5)
    const bassish = Math.abs(s) * (1 - Math.min(1, highish * 4))

    sumBass += bassish
    sumMid += midish
    sumHigh += highish

    const spectralProxy = Math.max(0, highish - prevDiff)
    flux.push(spectralProxy)
    prev = s
    prevDiff = highish
  }

  const inv = n > 0 ? 1 / n : 0
  const avgBass = clamp01(sumBass * inv * 2.2)
  const avgMid = clamp01(sumMid * inv * 2.0)
  const avgHigh = clamp01(sumHigh * inv * 3.5)
  const peakEnergy = clamp01(peak)
  const estimatedBpm = estimateTempo(flux, sampleRate / step)

  const seed = mixSeed(
    hashString(fileName),
    Math.round(duration * 1000),
    Math.round(avgBass * 1000),
    Math.round(avgMid * 1000),
    Math.round(avgHigh * 1000),
    Math.round(estimatedBpm),
  )

  return {
    seed,
    duration,
    sampleRate,
    fileName,
    avgBass,
    avgMid,
    avgHigh,
    peakEnergy,
    estimatedBpm,
    smart: null,
    smartReady: false,
  }
}

function mixToMono(buffer: AudioBuffer): Float32Array {
  const { numberOfChannels, length } = buffer
  if (numberOfChannels === 1) return buffer.getChannelData(0).slice(0)
  const out = new Float32Array(length)
  for (let c = 0; c < numberOfChannels; c++) {
    const ch = buffer.getChannelData(c)
    for (let i = 0; i < length; i++) out[i]! += ch[i]! / numberOfChannels
  }
  return out
}

function estimateTempo(flux: number[], analysisRate: number): number {
  if (flux.length < 128) return 120

  // Normalize flux
  let mean = 0
  for (const v of flux) mean += v
  mean /= flux.length
  const norm = flux.map((v) => v - mean)

  // Autocorrelation over tempo lag range (70–180 BPM)
  const minBpm = 70
  const maxBpm = 180
  const minLag = Math.floor((60 / maxBpm) * analysisRate)
  const maxLag = Math.floor((60 / minBpm) * analysisRate)

  let bestLag = minLag
  let bestScore = -Infinity
  for (let lag = minLag; lag <= maxLag; lag++) {
    let score = 0
    const limit = Math.min(norm.length - lag, analysisRate * 12)
    for (let i = 0; i < limit; i++) {
      score += norm[i]! * norm[i + lag]!
    }
    if (score > bestScore) {
      bestScore = score
      bestLag = lag
    }
  }

  const bpm = (60 * analysisRate) / bestLag
  // Prefer common dance tempos via doubling/halving into 90–160
  let adjusted = bpm
  while (adjusted < 90) adjusted *= 2
  while (adjusted > 160) adjusted /= 2
  return Math.round(adjusted)
}

function clamp01(v: number): number {
  return Math.min(1, Math.max(0, v))
}
