import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useAudioReactive } from './AudioReactiveContext'
import { ANIMUSIC_PALETTE } from '../lib/instruments'

/** Pipe Dream–inspired hall: violet air, wood floor, copper pipe runs. */
export function StageEnvironment({ variant }: { variant: 'band' | 'stage' }) {
  const { layout, frame } = useAudioReactive()
  const spot = useRef<THREE.SpotLight>(null)

  const sky = useMemo(() => new THREE.Color(layout.palette.bgTop), [layout.palette.bgTop])
  const floor = useMemo(() => new THREE.Color(layout.palette.wood), [layout.palette.wood])

  useFrame(() => {
    if (spot.current) {
      spot.current.intensity = 0.7 + frame.bands.energy * 0.9
      spot.current.position.x = Math.sin(frame.time * 0.2) * 4
    }
  })

  const hallW = variant === 'stage' ? 28 : 24
  const hallD = variant === 'stage' ? 32 : 28

  return (
    <>
      <color attach="background" args={[layout.palette.bgBottom]} />
      <fog attach="fog" args={[layout.palette.bgBottom, 16, 48]} />

      <mesh>
        <sphereGeometry args={[55, 32, 24]} />
        <meshBasicMaterial color={sky} side={THREE.BackSide} fog={false} />
      </mesh>

      {/* Soft violet fill — Animusic hall atmosphere */}
      <ambientLight intensity={0.22} color="#b89ad4" />
      <hemisphereLight args={['#6a4a8a', '#2a1a14', 0.55]} />
      <directionalLight
        position={[10, 16, 8]}
        intensity={1.05}
        castShadow
        shadow-mapSize={variant === 'band' ? [2048, 2048] : [1024, 1024]}
        shadow-camera-far={50}
        shadow-camera-left={-18}
        shadow-camera-right={18}
        shadow-camera-top={18}
        shadow-camera-bottom={-18}
        color="#ffe8c8"
      />
      <directionalLight position={[-8, 6, -4]} intensity={0.35} color="#8a6ab0" />
      <spotLight
        ref={spot}
        position={[0, 12, 4]}
        angle={0.6}
        penumbra={0.8}
        intensity={1}
        distance={36}
        color="#e8c090"
        castShadow={variant === 'band'}
      />
      <pointLight position={[6, 3, -2]} intensity={0.4} distance={14} color="#c4894a" />
      <pointLight position={[-6, 3, 2]} intensity={0.35} distance={14} color="#a080c0" />

      {/* Polished wood floor — large hall */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -2]} receiveShadow>
        <planeGeometry args={[hallW, hallD]} />
        <meshStandardMaterial color={floor} metalness={0.12} roughness={0.55} />
      </mesh>
      {/* Floor plank suggestion */}
      {Array.from({ length: 14 }).map((_, i) => (
        <mesh
          key={i}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[-hallW / 2 + 1 + i * 1.7, 0.01, -2]}
          receiveShadow
        >
          <planeGeometry args={[0.04, hallD * 0.92]} />
          <meshStandardMaterial color="#3a2818" roughness={0.7} metalness={0.05} />
        </mesh>
      ))}

      {/* Side walls */}
      <mesh position={[-hallW / 2, 4, -2]} receiveShadow>
        <boxGeometry args={[0.4, 9, hallD]} />
        <meshStandardMaterial color="#1a1224" roughness={0.9} />
      </mesh>
      <mesh position={[hallW / 2, 4, -2]} receiveShadow>
        <boxGeometry args={[0.4, 9, hallD]} />
        <meshStandardMaterial color="#1a1224" roughness={0.9} />
      </mesh>
      <mesh position={[0, 4, -hallD / 2 - 2]} receiveShadow>
        <boxGeometry args={[hallW, 9, 0.4]} />
        <meshStandardMaterial color="#140e1c" roughness={0.92} />
      </mesh>

      {/* Ceiling truss beams */}
      {[-6, -2, 2, 6].map((z) => (
        <mesh key={z} position={[0, 7.8, z]}>
          <boxGeometry args={[hallW - 2, 0.15, 0.15]} />
          <meshStandardMaterial
            color={ANIMUSIC_PALETTE.chrome}
            metalness={0.7}
            roughness={0.3}
          />
        </mesh>
      ))}

      <PipeNetwork />

      {/* Decorative diagonal horn racks (environment dressing, Pipe Dream vibe) */}
      <HornRack position={[-9.5, 0, -7]} rotationY={0.35} />
      <HornRack position={[9.5, 0, -7]} rotationY={-0.35} />
    </>
  )
}

function HornRack({
  position,
  rotationY,
}: {
  position: [number, number, number]
  rotationY: number
}) {
  return (
    <group position={position} rotation={[0, rotationY, 0.35]}>
      <mesh position={[0, 2.2, 0]} castShadow>
        <boxGeometry args={[0.2, 4.2, 0.2]} />
        <meshStandardMaterial color={ANIMUSIC_PALETTE.pipe} metalness={0.55} roughness={0.35} />
      </mesh>
      {Array.from({ length: 8 }).map((_, i) => (
        <mesh
          key={i}
          position={[0.15, 0.6 + i * 0.42, 0.35]}
          rotation={[0.4, 0, Math.PI / 2]}
          castShadow
        >
          <cylinderGeometry args={[0.18 - i * 0.008, 0.07, 0.75, 12]} />
          <meshStandardMaterial
            color={ANIMUSIC_PALETTE.copper}
            metalness={0.85}
            roughness={0.22}
          />
        </mesh>
      ))}
    </group>
  )
}

/** Floor/wall copper pipe runs connecting the hall like Pipe Dream. */
function PipeNetwork() {
  const runs: Array<{
    pos: [number, number, number]
    rot: [number, number, number]
    len: number
    r?: number
  }> = [
    { pos: [0, 0.18, 2], rot: [0, 0, Math.PI / 2], len: 18 },
    { pos: [-4, 0.18, -1], rot: [Math.PI / 2, 0, 0], len: 12 },
    { pos: [4, 0.18, -1], rot: [Math.PI / 2, 0, 0], len: 12 },
    { pos: [-7, 0.18, -4], rot: [0, 0, Math.PI / 2], len: 10 },
    { pos: [7, 0.18, -4], rot: [0, 0, Math.PI / 2], len: 10 },
    { pos: [0, 0.18, -8], rot: [0, 0, Math.PI / 2], len: 16 },
    // Vertical risers
    { pos: [-9, 2, -6], rot: [0, 0, 0], len: 4, r: 0.12 },
    { pos: [9, 2, -6], rot: [0, 0, 0], len: 4, r: 0.12 },
    { pos: [-5, 1.5, 3], rot: [0, 0, 0], len: 3, r: 0.1 },
    { pos: [5, 1.5, 3], rot: [0, 0, 0], len: 3, r: 0.1 },
  ]

  return (
    <group>
      {runs.map((p, i) => (
        <mesh key={i} position={p.pos} rotation={p.rot} castShadow receiveShadow>
          <cylinderGeometry args={[p.r ?? 0.14, p.r ?? 0.14, p.len, 12]} />
          <meshStandardMaterial
            color={i % 3 === 0 ? ANIMUSIC_PALETTE.copper : ANIMUSIC_PALETTE.pipe}
            metalness={0.78}
            roughness={0.28}
          />
        </mesh>
      ))}
      {/* Junction boxes */}
      {[
        [-4, 0.35, 2],
        [4, 0.35, 2],
        [0, 0.35, -8],
        [-7, 0.35, -4],
        [7, 0.35, -4],
      ].map((pos, i) => (
        <mesh key={`j${i}`} position={pos as [number, number, number]} castShadow>
          <boxGeometry args={[0.55, 0.4, 0.55]} />
          <meshStandardMaterial
            color={ANIMUSIC_PALETTE.chrome}
            metalness={0.65}
            roughness={0.35}
          />
        </mesh>
      ))}
    </group>
  )
}
