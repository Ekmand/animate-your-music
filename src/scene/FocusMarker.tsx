import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useAudioReactive } from './AudioReactiveContext'
import { focusLookPoint } from '../lib/mapper'

/** Soft ground ring under the current J/K focus. */
export function FocusMarker() {
  const { layout, camera: cam, frame } = useAudioReactive()
  const ring = useRef<THREE.Mesh>(null)
  const mat = useRef<THREE.MeshStandardMaterial>(null)

  const accent = useMemo(
    () => new THREE.Color(layout.palette.accent),
    [layout.palette.accent],
  )

  useFrame(() => {
    if (!ring.current || !mat.current) return
    const { point } = focusLookPoint(layout, cam.focusIndex)
    ring.current.position.set(point[0], 0.32, point[2])
    const pulse = 0.85 + Math.sin(frame.time * 3) * 0.08
    ring.current.scale.setScalar(pulse)
    mat.current.emissiveIntensity = cam.rig === 'close' ? 1.2 : 0.55
    mat.current.opacity = cam.rig === 'wide' ? 0.35 : 0.7
  })

  return (
    <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]}>
      <ringGeometry args={[0.85, 1.15, 40]} />
      <meshStandardMaterial
        ref={mat}
        color={accent}
        emissive={accent}
        emissiveIntensity={0.5}
        transparent
        opacity={0.5}
        depthWrite={false}
      />
    </mesh>
  )
}
