import { useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { useAudioReactive } from './AudioReactiveContext'
import { focusLookPoint, liveLevelFor, sampleChannel } from '../lib/mapper'

/**
 * Front-hemisphere camera only — never orbits behind the stage (avoids
 * random turn-arounds and clipping through the backdrop).
 *
 * Rig modes:
 * - wide: locked establishing shot
 * - close: locked on J/K focus target
 * - smart: gentle lateral drift + soft bias toward active focus, still in front
 */
export function CameraDirector() {
  const { camera } = useThree()
  const { frame, layout, mode, quality, profile, camera: camCtrl } = useAudioReactive()

  const look = useRef(new THREE.Vector3(0, 1.6, -2))
  const pos = useRef(new THREE.Vector3(0, 4.2, 16))
  const yaw = useRef(0)
  const smartFocusIdx = useRef(0)
  const hold = useRef(0)
  const candidate = useRef(0)
  const candidateT = useRef(0)

  useFrame((_, dt) => {
    const dtc = Math.min(0.033, Math.max(0.001, dt))
    const instruments = layout.instruments
    const rig = camCtrl.rig
    const t = frame.time

    // Manual focus from J/K
    let { point, label } = focusLookPoint(layout, camCtrl.focusIndex)
    void label

    // Smart mode may gently prefer a louder instrument, but only with hysteresis
    if (rig === 'smart' && instruments.length) {
      let bestIdx = smartFocusIdx.current
      let best = -1
      let cur = 0
      for (let i = 0; i < instruments.length; i++) {
        const inst = instruments[i]!
        const live = liveLevelFor(inst.id, frame.bands, frame.beatStrength)
        const level = sampleChannel(profile, inst.channel, t, live)
        if (i === smartFocusIdx.current) cur = level
        if (level > best) {
          best = level
          bestIdx = i
        }
      }
      hold.current = Math.max(0, hold.current - dtc)
      if (bestIdx !== smartFocusIdx.current && best > cur * 1.7 + 0.18 && best > 0.55) {
        if (candidate.current !== bestIdx) {
          candidate.current = bestIdx
          candidateT.current = 0
        }
        candidateT.current += dtc
        if (candidateT.current > 1.1 && hold.current <= 0) {
          smartFocusIdx.current = bestIdx
          hold.current = 5
          candidateT.current = 0
        }
      } else {
        candidateT.current = Math.max(0, candidateT.current - dtc)
      }

      // Soft blend manual J/K focus with smart pick (manual still wins mostly)
      const smartInst = instruments[smartFocusIdx.current]
      if (smartInst) {
        const sp: [number, number, number] = [
          smartInst.position[0],
          smartInst.position[1] + 1.4,
          smartInst.position[2],
        ]
        point = [
          point[0] * 0.55 + sp[0] * 0.45,
          point[1] * 0.55 + sp[1] * 0.45,
          point[2] * 0.55 + sp[2] * 0.45,
        ]
      }
    }

    const lookTarget = new THREE.Vector3(point[0], point[1], point[2])
    // Hall center — deep enough to see the Pipe Dream corridors
    const stageCenter = new THREE.Vector3(0, 1.6, -2.5)

    // Desired yaw kept in front of hall only
    let desiredYaw = 0
    let radius = quality === 'low' ? 17 : mode === 'visualizer' ? 12 : 16
    let height = 4.2

    if (rig === 'wide') {
      desiredYaw = Math.sin(t * 0.035) * 0.22
      lookTarget.copy(stageCenter)
      radius = quality === 'low' ? 18 : 16.5
      height = 4.6
    } else if (rig === 'close') {
      desiredYaw = THREE.MathUtils.clamp(lookTarget.x * 0.08, -0.4, 0.4)
      radius = 6.5
      height = 2.7
    } else {
      desiredYaw = THREE.MathUtils.clamp(
        Math.sin(t * 0.04) * 0.25 + lookTarget.x * 0.05,
        -0.45,
        0.45,
      )
      lookTarget.lerp(stageCenter, 0.4)
      radius = 14
      height = 4.0
    }

    yaw.current += (desiredYaw - yaw.current) * (1 - Math.exp(-dtc * 1.4))

    // Camera always on +Z side looking down the hall (−Z)
    const focusX = rig === 'close' ? lookTarget.x * 0.4 : lookTarget.x * 0.12
    const targetX = Math.sin(yaw.current) * radius * 0.35 + focusX
    const targetZ = Math.max(8, Math.cos(yaw.current) * radius)
    const targetY = height + (rig === 'close' ? 0.1 : 0)

    const clampedZ = Math.max(8, targetZ)
    const clampedY = Math.max(2.0, Math.min(6.5, targetY))
    const clampedX = THREE.MathUtils.clamp(targetX, -10, 10)

    const desiredPos = new THREE.Vector3(clampedX, clampedY, clampedZ)
    const follow = rig === 'close' ? 2.2 : 1.3
    pos.current.lerp(desiredPos, 1 - Math.exp(-dtc * follow))

    const lookFollow = rig === 'close' ? 2.4 : 1.2
    look.current.lerp(lookTarget, 1 - Math.exp(-dtc * lookFollow))

    camera.position.copy(pos.current)
    camera.lookAt(look.current)

    if ('fov' in camera) {
      const cam = camera as THREE.PerspectiveCamera
      const fovTarget = rig === 'close' ? 34 : rig === 'wide' ? 48 : 42
      cam.fov += (fovTarget - cam.fov) * (1 - Math.exp(-dtc * 1.5))
      cam.updateProjectionMatrix()
    }
  })

  return null
}
