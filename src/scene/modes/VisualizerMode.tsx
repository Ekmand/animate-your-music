import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useAudioReactive } from '../AudioReactiveContext'

/** Lighter reactive bars + rings for weaker devices / quick preview. */
export function VisualizerMode() {
  const { frame, layout } = useAudioReactive()
  const bars = useRef<THREE.Group>(null)
  const ring = useRef<THREE.Mesh>(null)

  const colors = useMemo(() => {
    return layout.instruments.map((m) => new THREE.Color().setHSL(m.hue / 360, 0.55, 0.5))
  }, [layout.instruments])

  useFrame(() => {
    const { bass, mid, high, energy } = frame.bands
    if (bars.current) {
      bars.current.children.forEach((child, i) => {
        const v = i % 3 === 0 ? bass : i % 3 === 1 ? mid : high
        const h = 0.3 + v * 3.2
        child.scale.y = h
        child.position.y = h / 2
      })
    }
    if (ring.current) {
      ring.current.scale.setScalar(1.5 + energy * 1.2)
      ring.current.rotation.z = frame.time * 0.4
    }
  })

  return (
    <>
      <color attach="background" args={[layout.palette.bgBottom]} />
      <fog attach="fog" args={[layout.palette.bgBottom, 8, 28]} />
      <ambientLight intensity={0.45} />
      <directionalLight position={[4, 8, 2]} intensity={1.1} color={layout.palette.accent} />

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <circleGeometry args={[10, 48]} />
        <meshStandardMaterial color={layout.palette.bgTop} metalness={0.2} roughness={0.85} />
      </mesh>

      <group ref={bars} position={[0, 0, 0]}>
        {Array.from({ length: 24 }).map((_, i) => {
          const a = (i / 24) * Math.PI * 2
          const r = 2.8
          return (
            <mesh key={i} position={[Math.cos(a) * r, 0.2, Math.sin(a) * r]}>
              <boxGeometry args={[0.22, 1, 0.22]} />
              <meshStandardMaterial
                color={colors[i % colors.length]}
                emissive={colors[i % colors.length]}
                emissiveIntensity={0.2}
                metalness={0.3}
                roughness={0.4}
              />
            </mesh>
          )
        })}
      </group>

      <mesh ref={ring} position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <torusGeometry args={[2.2, 0.04, 8, 64]} />
        <meshStandardMaterial
          color={layout.palette.accent}
          emissive={layout.palette.accent}
          emissiveIntensity={0.6}
        />
      </mesh>
    </>
  )
}
