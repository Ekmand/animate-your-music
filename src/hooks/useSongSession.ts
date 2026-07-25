import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AudioEngine } from '../audio/AudioEngine'
import { buildFastProfile } from '../audio/analyseFast'
import { runSmartAnalyse } from '../audio/runSmartAnalyse'
import { buildStageLayout, focusLookPoint } from '../lib/mapper'
import { CAMERA_RIG_LABELS } from '../lib/instruments'
import type {
  CameraRigMode,
  LiveAudioFrame,
  QualityPreset,
  SongProfile,
  StageLayout,
  VisualMode,
} from '../types/audio'
import { defaultFrame } from '../scene/AudioReactiveContext'

export type SessionStatus = 'idle' | 'loading' | 'ready' | 'error'

const RIG_ORDER: CameraRigMode[] = ['wide', 'close', 'smart']

export function useSongSession() {
  const engineRef = useRef<AudioEngine | null>(null)
  if (!engineRef.current) engineRef.current = new AudioEngine()

  const [status, setStatus] = useState<SessionStatus>('idle')
  const [error, setError] = useState<string | null>(null)
  const [profile, setProfile] = useState<SongProfile | null>(null)
  const [mode, setMode] = useState<VisualMode>('band')
  const [quality, setQuality] = useState<QualityPreset>(() => detectDefaultQuality())
  const [frame, setFrame] = useState<LiveAudioFrame>(defaultFrame)
  const [playing, setPlaying] = useState(false)
  const [smartProgress, setSmartProgress] = useState(0)
  const [fileName, setFileName] = useState<string | null>(null)
  const [cameraRig, setCameraRig] = useState<CameraRigMode>('wide')
  const [focusIndex, setFocusIndex] = useState(0)

  useEffect(() => {
    const engine = engineRef.current!
    const unsub = engine.subscribe((f) => {
      setFrame(f)
      setPlaying(engine.isPlaying())
    })
    return () => {
      unsub()
      engine.stop()
    }
  }, [])

  const layout: StageLayout | null = useMemo(() => {
    if (!profile) return null
    return buildStageLayout(profile, mode)
  }, [profile, mode])

  // Reset focus when layout changes
  useEffect(() => {
    setFocusIndex(0)
  }, [layout?.seed, mode])

  const focusLabel = useMemo(() => {
    if (!layout?.focusTargets.length) return 'Stage'
    return focusLookPoint(layout, focusIndex).label
  }, [layout, focusIndex])

  const cycleFocus = useCallback(
    (dir: -1 | 1) => {
      if (!layout?.focusTargets.length) return
      const n = layout.focusTargets.length
      setFocusIndex((i) => (i + dir + n) % n)
    },
    [layout],
  )

  const cycleCameraRig = useCallback(() => {
    setCameraRig((r) => {
      const idx = RIG_ORDER.indexOf(r)
      return RIG_ORDER[(idx + 1) % RIG_ORDER.length]!
    })
  }, [])

  // Keyboard: J / K focus, G camera rig
  useEffect(() => {
    if (status !== 'ready') return

    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return

      const key = e.key.toLowerCase()
      if (key === 'j') {
        e.preventDefault()
        cycleFocus(-1)
      } else if (key === 'k') {
        e.preventDefault()
        cycleFocus(1)
      } else if (key === 'g') {
        e.preventDefault()
        cycleCameraRig()
      }
    }

    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [status, cycleFocus, cycleCameraRig])

  const loadFile = useCallback(async (file: File) => {
    setStatus('loading')
    setError(null)
    setSmartProgress(0)
    setFileName(file.name)
    setPlaying(false)
    setCameraRig('wide')
    setFocusIndex(0)

    try {
      const engine = engineRef.current!
      engine.stop()
      const buffer = await engine.decode(file)
      const fast = buildFastProfile(buffer, file.name)
      setProfile(fast)
      setStatus('ready')

      await engine.play(0)
      setPlaying(true)

      void runSmartAnalyse(buffer, setSmartProgress)
        .then((smart) => {
          setProfile((prev) =>
            prev
              ? {
                  ...prev,
                  smart,
                  smartReady: true,
                  estimatedBpm: smart.tempoBpm || prev.estimatedBpm,
                }
              : prev,
          )
          setSmartProgress(1)
        })
        .catch((err) => {
          console.warn('Smart analysis failed; continuing with fast path', err)
          setSmartProgress(0)
        })
    } catch (e) {
      setStatus('error')
      setError(e instanceof Error ? e.message : 'Could not decode that audio file')
      setProfile(null)
    }
  }, [])

  const loadDemo = useCallback(async () => {
    setStatus('loading')
    setError(null)
    try {
      const res = await fetch('/demos/pompeii-mmxxiii.mp3')
      if (!res.ok) throw new Error('Demo song failed to load')
      const blob = await res.blob()
      const file = new File([blob], 'Bastille & Hans Zimmer - Pompeii MMXXIII.mp3', {
        type: blob.type || 'audio/mpeg',
      })
      await loadFile(file)
    } catch (e) {
      setStatus('error')
      setError(e instanceof Error ? e.message : 'Could not load demo song')
    }
  }, [loadFile])

  const togglePlay = useCallback(async () => {
    const engine = engineRef.current!
    await engine.toggle()
    setPlaying(engine.isPlaying())
  }, [])

  const seekRatio = useCallback(async (ratio: number) => {
    const engine = engineRef.current!
    const dur = engine.getDuration()
    if (!dur) return
    const wasPlaying = engine.isPlaying()
    await engine.play(ratio * dur)
    if (!wasPlaying) engine.pause()
    setPlaying(engine.isPlaying())
  }, [])

  return {
    status,
    error,
    profile,
    layout,
    mode,
    setMode,
    quality,
    setQuality,
    frame,
    playing,
    smartProgress,
    fileName,
    loadFile,
    loadDemo,
    togglePlay,
    seekRatio,
    duration: profile?.duration ?? 0,
    currentTime: frame.time,
    cameraRig,
    focusIndex,
    focusLabel,
    cameraRigLabel: CAMERA_RIG_LABELS[cameraRig],
    cycleFocus,
    cycleCameraRig,
  }
}

function detectDefaultQuality(): QualityPreset {
  if (typeof navigator === 'undefined') return 'high'
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory
  if (mem !== undefined && mem <= 4) return 'low'
  if (/Mobi|Android/i.test(navigator.userAgent)) return 'medium'
  return 'high'
}
