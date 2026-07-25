import type { BandLevels, LiveAudioFrame } from '../types/audio'

type FrameListener = (frame: LiveAudioFrame) => void

/**
 * Web Audio playback + live FFT band analysis + simple onset/beat detection.
 */
export class AudioEngine {
  private ctx: AudioContext | null = null
  private source: AudioBufferSourceNode | null = null
  private analyser: AnalyserNode | null = null
  private gain: GainNode | null = null
  private buffer: AudioBuffer | null = null
  private freqData: Uint8Array<ArrayBuffer> | null = null
  private startedAt = 0
  private pausedAt = 0
  private playing = false
  private raf = 0
  private listeners = new Set<FrameListener>()
  private prevEnergy = 0
  private beatCooldown = 0

  async ensureContext(): Promise<AudioContext> {
    if (!this.ctx) {
      this.ctx = new AudioContext()
    }
    if (this.ctx.state === 'suspended') {
      await this.ctx.resume()
    }
    return this.ctx
  }

  async decode(file: File): Promise<AudioBuffer> {
    const ctx = await this.ensureContext()
    const ab = await file.arrayBuffer()
    this.buffer = await ctx.decodeAudioData(ab.slice(0))
    return this.buffer
  }

  getBuffer(): AudioBuffer | null {
    return this.buffer
  }

  isPlaying(): boolean {
    return this.playing
  }

  getCurrentTime(): number {
    if (!this.ctx) return 0
    if (this.playing) return Math.max(0, this.ctx.currentTime - this.startedAt)
    return this.pausedAt
  }

  getDuration(): number {
    return this.buffer?.duration ?? 0
  }

  subscribe(fn: FrameListener): () => void {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }

  async play(fromTime = 0): Promise<void> {
    const ctx = await this.ensureContext()
    if (!this.buffer) throw new Error('No audio loaded')

    this.stopSourceOnly()

    this.analyser = ctx.createAnalyser()
    this.analyser.fftSize = 2048
    this.analyser.smoothingTimeConstant = 0.75
    this.freqData = new Uint8Array(
      new ArrayBuffer(this.analyser.frequencyBinCount),
    )

    this.gain = ctx.createGain()
    this.gain.gain.value = 1

    this.source = ctx.createBufferSource()
    this.source.buffer = this.buffer
    this.source.connect(this.gain)
    this.gain.connect(this.analyser)
    this.analyser.connect(ctx.destination)

    const offset = Math.min(Math.max(0, fromTime), this.buffer.duration)
    this.source.start(0, offset)
    this.startedAt = ctx.currentTime - offset
    this.pausedAt = offset
    this.playing = true

    this.source.onended = () => {
      if (!this.playing) return
      this.playing = false
      this.pausedAt = this.buffer?.duration ?? 0
      cancelAnimationFrame(this.raf)
    }

    this.tick()
  }

  pause(): void {
    if (!this.playing) return
    this.pausedAt = this.getCurrentTime()
    this.playing = false
    this.stopSourceOnly()
    cancelAnimationFrame(this.raf)
  }

  async toggle(): Promise<void> {
    if (this.playing) this.pause()
    else await this.play(this.pausedAt)
  }

  stop(): void {
    this.playing = false
    this.pausedAt = 0
    this.stopSourceOnly()
    cancelAnimationFrame(this.raf)
  }

  dispose(): void {
    this.stop()
    void this.ctx?.close()
    this.ctx = null
    this.listeners.clear()
  }

  private stopSourceOnly(): void {
    try {
      this.source?.stop()
    } catch {
      /* already stopped */
    }
    this.source?.disconnect()
    this.gain?.disconnect()
    this.analyser?.disconnect()
    this.source = null
  }

  private tick = (): void => {
    if (!this.playing || !this.analyser || !this.freqData) return
    this.analyser.getByteFrequencyData(this.freqData)
    const bands = this.computeBands(this.freqData, this.ctx!.sampleRate)
    const energy = bands.energy

    // Spectral flux-ish beat: energy jump above adaptive threshold
    const delta = energy - this.prevEnergy
    this.prevEnergy = energy * 0.85 + this.prevEnergy * 0.15
    let beat = false
    let beatStrength = 0
    // Sensitive enough for compressed cinematic mixes (Pompeii, etc.)
    if (this.beatCooldown <= 0 && delta > 0.028 && energy > 0.08) {
      beat = true
      beatStrength = Math.min(1, delta * 6.5 + energy * 0.15)
      this.beatCooldown = 5
    } else {
      this.beatCooldown = Math.max(0, this.beatCooldown - 1)
    }

    const frame: LiveAudioFrame = {
      time: this.getCurrentTime(),
      bands,
      beat,
      beatStrength,
    }
    for (const fn of this.listeners) fn(frame)

    this.raf = requestAnimationFrame(this.tick)
  }

  private computeBands(data: Uint8Array, sampleRate: number): BandLevels {
    const binHz = sampleRate / (data.length * 2)
    let bass = 0
    let mid = 0
    let high = 0
    let bassN = 0
    let midN = 0
    let highN = 0

    for (let i = 0; i < data.length; i++) {
      const hz = i * binHz
      const v = (data[i] ?? 0) / 255
      if (hz < 150) {
        bass += v
        bassN++
      } else if (hz < 2000) {
        mid += v
        midN++
      } else if (hz < 8000) {
        high += v
        highN++
      }
    }

    const b = bassN ? bass / bassN : 0
    const m = midN ? mid / midN : 0
    const h = highN ? high / highN : 0
    const energy = Math.min(1, b * 0.45 + m * 0.35 + h * 0.2)
    return { bass: b, mid: m, high: h, energy }
  }
}
