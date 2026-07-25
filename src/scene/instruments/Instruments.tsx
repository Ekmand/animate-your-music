import { useMemo, useRef, type MutableRefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useAudioReactive } from '../AudioReactiveContext'
import { driveInstrumentLevel } from '../../audio/instrumentDrive'
import { useArticulation, type Articulation } from '../useArticulation'
import type { InstrumentMapping } from '../../types/audio'

export function InstrumentRig({ mapping }: { mapping: InstrumentMapping }) {
  switch (mapping.id) {
    case 'kick':
      return <KickDrum mapping={mapping} />
    case 'snare':
      return <SnareDrum mapping={mapping} />
    case 'timpani':
      return <Timpani mapping={mapping} />
    case 'bass':
      return <BassPlucker mapping={mapping} />
    case 'brass':
      return <AbstractBrass mapping={mapping} />
    case 'keys':
      return <PianoSynth mapping={mapping} />
    case 'strings':
      return <StringSection mapping={mapping} />
    case 'pad':
      return <PadBloom mapping={mapping} />
  }
}

function useDrive(mapping: InstrumentMapping) {
  const { frame, profile } = useAudioReactive()
  const level = driveInstrumentLevel(
    mapping.id,
    frame.bands,
    frame.beatStrength,
    profile,
    frame.time,
  )
  return { level, time: frame.time }
}

function useArt(
  level: number,
  options: Parameters<typeof useArticulation>[0],
): MutableRefObject<Articulation> {
  const step = useArticulation(options)
  const art = useRef<Articulation>({
    strike: 0,
    pulse: 0,
    sustain: 0,
    level: 0,
  })
  useFrame((_, dt) => {
    art.current = step(level, dt)
  })
  return art
}

function Pedestal({ color, width = 1.3 }: { color: string; width?: number }) {
  return (
    <group>
      <mesh position={[0, 0.08, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[width * 0.55, width * 0.65, 0.16, 20]} />
        <meshStandardMaterial color={color} metalness={0.65} roughness={0.32} />
      </mesh>
      <mesh position={[0, 0.22, 0]} receiveShadow>
        <cylinderGeometry args={[width * 0.42, width * 0.5, 0.12, 16]} />
        <meshStandardMaterial color="#3a2818" roughness={0.75} metalness={0.15} />
      </mesh>
      {/* Short feeder pipe stub — Pipe Dream connective tissue */}
      <mesh position={[width * 0.55, 0.18, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.08, 0.08, width * 0.5, 10]} />
        <meshStandardMaterial color="#b87333" metalness={0.8} roughness={0.25} />
      </mesh>
    </group>
  )
}

function LiveImpact({
  art,
  position,
  color,
  scale = 1,
}: {
  art: MutableRefObject<Articulation>
  position: [number, number, number]
  color: string
  scale?: number
}) {
  const ring = useRef<THREE.Mesh>(null)
  const glow = useRef<THREE.Mesh>(null)
  const mat = useRef<THREE.MeshStandardMaterial>(null)
  const glowMat = useRef<THREE.MeshStandardMaterial>(null)

  useFrame(() => {
    const a = Math.min(1, art.current.pulse)
    if (ring.current) {
      const s = (0.3 + (1 - a) * 1.1) * scale
      ring.current.scale.set(s, s, s)
      ring.current.visible = a > 0.04
    }
    if (glow.current) {
      glow.current.scale.setScalar((0.18 + a * 0.4) * scale)
      glow.current.visible = a > 0.04
    }
    if (mat.current) mat.current.opacity = a * 0.85
    if (glowMat.current) {
      glowMat.current.opacity = a * 0.5
      glowMat.current.emissiveIntensity = a * 2
    }
  })

  return (
    <group position={position}>
      <mesh ref={glow}>
        <sphereGeometry args={[0.16, 10, 10]} />
        <meshStandardMaterial
          ref={glowMat}
          color={color}
          emissive={color}
          emissiveIntensity={1}
          transparent
          opacity={0}
          depthWrite={false}
        />
      </mesh>
      <mesh ref={ring} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.28, 0.025, 8, 24]} />
        <meshStandardMaterial
          ref={mat}
          color={color}
          emissive={color}
          emissiveIntensity={1.4}
          transparent
          opacity={0}
          depthWrite={false}
        />
      </mesh>
    </group>
  )
}

/** Orchestral timpani — large kettle drums with overhead mallet. */
function Timpani({ mapping }: { mapping: InstrumentMapping }) {
  const arm = useRef<THREE.Group>(null)
  const head = useRef<THREE.Mesh>(null)
  const bowl = useRef<THREE.Group>(null)
  const { level } = useDrive(mapping)
  const art = useArt(level, { threshold: 0.045, cooldown: 0.1, mode: 'percussive' })
  const color = useMemo(
    () => new THREE.Color().setHSL(mapping.hue / 360, 0.42, 0.38),
    [mapping.hue],
  )
  const REST = 0.85
  const HIT = 0.05

  useFrame(() => {
    const a = art.current
    if (arm.current) arm.current.rotation.x = THREE.MathUtils.lerp(REST, HIT, a.strike)
    if (head.current) {
      head.current.position.y = 1.05 - a.pulse * 0.05
      head.current.scale.set(1 + a.pulse * 0.04, 1, 1 + a.pulse * 0.04)
    }
    if (bowl.current) bowl.current.position.y = a.pulse * 0.03
  })

  return (
    <group position={mapping.position} scale={mapping.scale}>
      <Pedestal color="#8a7a60" width={1.8} />
      <group ref={bowl} position={[0, 0.3, 0]}>
        {/* Kettle */}
        <mesh position={[0, 0.55, 0]} castShadow>
          <cylinderGeometry args={[0.95, 0.55, 0.95, 28]} />
          <meshStandardMaterial color={color} metalness={0.75} roughness={0.28} />
        </mesh>
        <mesh position={[0, 0.2, 0]} castShadow>
          <cylinderGeometry args={[0.55, 0.45, 0.25, 20]} />
          <meshStandardMaterial color="#5a4a32" metalness={0.5} roughness={0.4} />
        </mesh>
        {/* Head */}
        <mesh ref={head} position={[0, 1.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.92, 28]} />
          <meshStandardMaterial color="#e8dcc8" roughness={0.88} />
        </mesh>
        <mesh position={[0, 1.02, 0]}>
          <torusGeometry args={[0.93, 0.04, 8, 28]} />
          <meshStandardMaterial color="#c4b59a" metalness={0.7} roughness={0.3} />
        </mesh>

        {/* Second smaller drum beside */}
        <mesh position={[1.15, 0.45, 0.15]} castShadow>
          <cylinderGeometry args={[0.55, 0.35, 0.7, 22]} />
          <meshStandardMaterial color={color} metalness={0.72} roughness={0.3} />
        </mesh>
        <mesh position={[1.15, 0.82, 0.15]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.53, 22]} />
          <meshStandardMaterial color="#efe6d4" roughness={0.88} />
        </mesh>

        {/* Overhead mallet gantry */}
        <mesh position={[0, 1.9, -0.35]} castShadow>
          <boxGeometry args={[0.15, 0.15, 0.9]} />
          <meshStandardMaterial color="#9a8b72" metalness={0.55} roughness={0.35} />
        </mesh>
        <group ref={arm} position={[0, 1.85, -0.1]}>
          <mesh position={[0, -0.35, 0.15]} castShadow>
            <cylinderGeometry args={[0.04, 0.035, 0.85, 8]} />
            <meshStandardMaterial color="#5a3d28" />
          </mesh>
          <mesh position={[0, -0.8, 0.22]}>
            <sphereGeometry args={[0.16, 12, 12]} />
            <meshStandardMaterial color="#2a2218" roughness={0.45} />
          </mesh>
        </group>
      </group>
      <LiveImpact art={art} position={[0, 1.1, 0]} color="#ffe6b0" scale={1.2} />
    </group>
  )
}

/** Kick: beater swings on a fixed rest→contact arc. */
function KickDrum({ mapping }: { mapping: InstrumentMapping }) {
  const arm = useRef<THREE.Group>(null)
  const head = useRef<THREE.Mesh>(null)
  const { level } = useDrive(mapping)
  const art = useArt(level, { threshold: 0.05, cooldown: 0.11, mode: 'percussive' })
  const color = useMemo(
    () => new THREE.Color().setHSL(mapping.hue / 360, 0.58, 0.4),
    [mapping.hue],
  )
  const metal = '#c4b59a'
  const REST = 0.95
  const HIT = -0.48

  useFrame(() => {
    const a = art.current
    if (arm.current) arm.current.rotation.z = THREE.MathUtils.lerp(REST, HIT, a.strike)
    if (head.current) {
      const squash = 1 - a.pulse * 0.12
      head.current.scale.set(1 + a.pulse * 0.06, squash, 1 + a.pulse * 0.06)
    }
  })

  return (
    <group position={mapping.position} scale={mapping.scale}>
      <Pedestal color={metal} width={1.65} />
      <group position={[0, 0.35, 0]}>
        <mesh position={[0, 0.85, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.95, 0.95, 1.15, 28]} />
          <meshStandardMaterial color={color} metalness={0.28} roughness={0.46} />
        </mesh>
        <mesh position={[0.58, 0.85, 0]} rotation={[0, 0, Math.PI / 2]}>
          <torusGeometry args={[0.96, 0.05, 8, 28]} />
          <meshStandardMaterial color={metal} metalness={0.78} roughness={0.22} />
        </mesh>
        <mesh ref={head} position={[0.58, 0.85, 0]} rotation={[0, Math.PI / 2, 0]}>
          <circleGeometry args={[0.92, 28]} />
          <meshStandardMaterial color="#efe6d4" roughness={0.9} />
        </mesh>
        <mesh position={[-0.58, 0.85, 0]} rotation={[0, -Math.PI / 2, 0]}>
          <circleGeometry args={[0.92, 28]} />
          <meshStandardMaterial color="#e8dcc8" roughness={0.9} />
        </mesh>

        <mesh position={[1.15, 0.4, 0]} castShadow>
          <boxGeometry args={[0.2, 0.9, 0.2]} />
          <meshStandardMaterial color={metal} metalness={0.7} roughness={0.28} />
        </mesh>

        {/* Pivot placed so HIT angle lands beater on head center */}
        <group ref={arm} position={[1.05, 1.5, 0]}>
          <mesh position={[0.52, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.048, 0.042, 1.05, 8]} />
            <meshStandardMaterial color="#5a3d28" roughness={0.65} />
          </mesh>
          <mesh position={[1.05, 0, 0]} castShadow>
            <sphereGeometry args={[0.18, 14, 14]} />
            <meshStandardMaterial color="#1a1612" roughness={0.4} />
          </mesh>
        </group>
      </group>
      <LiveImpact art={art} position={[0.58, 1.2, 0]} color="#ffe6b0" scale={1} />
    </group>
  )
}

function SnareDrum({ mapping }: { mapping: InstrumentMapping }) {
  const armL = useRef<THREE.Group>(null)
  const armR = useRef<THREE.Group>(null)
  const head = useRef<THREE.Mesh>(null)
  const { level } = useDrive(mapping)
  const art = useArt(level, { threshold: 0.045, cooldown: 0.1, mode: 'percussive' })
  const color = useMemo(
    () => new THREE.Color().setHSL(mapping.hue / 360, 0.52, 0.48),
    [mapping.hue],
  )
  const REST = -1.15
  const HIT = -0.08

  useFrame(() => {
    const a = art.current
    if (armL.current) armL.current.rotation.x = THREE.MathUtils.lerp(REST, HIT, a.strike)
    if (armR.current)
      armR.current.rotation.x = THREE.MathUtils.lerp(REST + 0.08, HIT + 0.04, a.strike)
    if (head.current) {
      head.current.position.y = 1.24 - a.pulse * 0.035
    }
  })

  return (
    <group position={mapping.position} scale={mapping.scale}>
      <Pedestal color="#b8a888" width={1.1} />
      {[0, 1, 2].map((i) => {
        const ang = (i / 3) * Math.PI * 2 + 0.4
        return (
          <mesh
            key={i}
            position={[Math.cos(ang) * 0.45, 0.55, Math.sin(ang) * 0.45]}
            rotation={[0.4, -ang, 0]}
            castShadow
          >
            <cylinderGeometry args={[0.03, 0.03, 0.9, 6]} />
            <meshStandardMaterial color="#8a8070" metalness={0.65} roughness={0.32} />
          </mesh>
        )
      })}
      <mesh position={[0, 1.05, 0]} castShadow>
        <cylinderGeometry args={[0.58, 0.58, 0.38, 24]} />
        <meshStandardMaterial color={color} metalness={0.62} roughness={0.28} />
      </mesh>
      <mesh ref={head} position={[0, 1.25, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.56, 24]} />
        <meshStandardMaterial color="#f4efe6" roughness={0.85} />
      </mesh>

      <mesh position={[0, 1.65, -0.55]} castShadow>
        <boxGeometry args={[0.95, 0.12, 0.12]} />
        <meshStandardMaterial color="#9a8b72" metalness={0.55} roughness={0.35} />
      </mesh>

      <group ref={armL} position={[-0.22, 1.65, -0.42]}>
        <mesh position={[0, -0.38, 0.18]} rotation={[0.25, 0, 0.1]} castShadow>
          <cylinderGeometry args={[0.028, 0.02, 0.88, 6]} />
          <meshStandardMaterial color="#e0c49a" />
        </mesh>
      </group>
      <group ref={armR} position={[0.22, 1.65, -0.42]}>
        <mesh position={[0, -0.38, 0.18]} rotation={[0.25, 0, -0.08]} castShadow>
          <cylinderGeometry args={[0.028, 0.02, 0.88, 6]} />
          <meshStandardMaterial color="#e0c49a" />
        </mesh>
      </group>
      <LiveImpact art={art} position={[0, 1.28, 0.05]} color="#fff0c8" scale={0.75} />
    </group>
  )
}

function BassPlucker({ mapping }: { mapping: InstrumentMapping }) {
  const arm = useRef<THREE.Group>(null)
  const stringRefs = useRef<(THREE.Mesh | null)[]>([])
  const { level, time } = useDrive(mapping)
  const art = useArt(level, { threshold: 0.05, cooldown: 0.12, mode: 'percussive' })
  const color = useMemo(
    () => new THREE.Color().setHSL(mapping.hue / 360, 0.5, 0.38),
    [mapping.hue],
  )
  const REST = 0.7
  const HIT = -0.35

  useFrame(() => {
    const a = art.current
    if (arm.current) arm.current.rotation.z = THREE.MathUtils.lerp(REST, HIT, a.strike)
    stringRefs.current.forEach((mesh, i) => {
      if (!mesh) return
      const vib = a.sustain * Math.sin(time * (28 + i * 9) + i) * 0.035
      mesh.position.x = (i - 1) * 0.2 + vib
    })
  })

  return (
    <group position={mapping.position} scale={mapping.scale}>
      <Pedestal color="#8a7355" width={1.35} />
      <mesh position={[0, 1.1, 0]} castShadow>
        <boxGeometry args={[1.5, 1.45, 0.6]} />
        <meshStandardMaterial color={color} metalness={0.35} roughness={0.42} />
      </mesh>
      <mesh position={[0, 1.1, 0.32]}>
        <boxGeometry args={[1.15, 1.1, 0.05]} />
        <meshStandardMaterial color="#2a2218" roughness={0.9} />
      </mesh>
      {[0, 1, 2].map((i) => (
        <mesh
          key={i}
          ref={(el) => {
            stringRefs.current[i] = el
          }}
          position={[(i - 1) * 0.2, 1.35, 0.36]}
        >
          <cylinderGeometry args={[0.016, 0.016, 1.55, 6]} />
          <meshStandardMaterial color="#e8d5a8" metalness={0.8} roughness={0.2} />
        </mesh>
      ))}
      <mesh position={[0.9, 1.5, 0.12]} castShadow>
        <cylinderGeometry args={[0.08, 0.1, 0.45, 10]} />
        <meshStandardMaterial color="#b09a78" metalness={0.6} roughness={0.3} />
      </mesh>
      <group ref={arm} position={[0.65, 1.5, 0.38]}>
        <mesh position={[0.28, -0.12, 0]} rotation={[0, 0, -0.35]} castShadow>
          <cylinderGeometry args={[0.038, 0.032, 0.75, 8]} />
          <meshStandardMaterial color="#5c4030" />
        </mesh>
        <mesh position={[0.52, -0.35, 0.04]}>
          <boxGeometry args={[0.16, 0.09, 0.18]} />
          <meshStandardMaterial color="#1f1a14" />
        </mesh>
      </group>
      <LiveImpact art={art} position={[0, 1.35, 0.5]} color="#ffd89a" scale={0.65} />
    </group>
  )
}

/** Pipe Dream–style diagonal copper horn rack. */
function AbstractBrass({ mapping }: { mapping: InstrumentMapping }) {
  const rack = useRef<THREE.Group>(null)
  const bells = useRef<THREE.Group>(null)
  const { level, time } = useDrive(mapping)
  const art = useArt(level, { threshold: 0.04, cooldown: 0.14, mode: 'sustained' })
  const color = useMemo(
    () => new THREE.Color().setHSL(mapping.hue / 360, 0.55, 0.45),
    [mapping.hue],
  )

  useFrame(() => {
    const a = art.current
    if (rack.current) {
      rack.current.rotation.z = 0.28 + a.sustain * 0.12
    }
    if (bells.current) {
      bells.current.children.forEach((child, i) => {
        const flare = 1 + a.sustain * 0.18 + a.pulse * 0.12 + Math.sin(time * 5 + i) * 0.015
        child.scale.setScalar(flare)
        const mat = (child as THREE.Mesh).material as THREE.MeshStandardMaterial
        if (mat) mat.emissiveIntensity = a.sustain * 0.35 + a.pulse * 0.4
      })
    }
  })

  return (
    <group position={mapping.position} scale={mapping.scale}>
      <Pedestal color="#8a6a48" width={1.5} />
      {/* Angled spine like Pipe Dream horn banks */}
      <group ref={rack} position={[0, 0.4, 0]} rotation={[0, -0.4, 0.3]}>
        <mesh position={[0, 2.0, 0]} castShadow>
          <boxGeometry args={[0.22, 3.8, 0.22]} />
          <meshStandardMaterial color="#9a7a55" metalness={0.6} roughness={0.32} />
        </mesh>
        <mesh position={[0, 0.3, 0]} castShadow>
          <cylinderGeometry args={[0.2, 0.28, 0.5, 12]} />
          <meshStandardMaterial color="#6a5a42" metalness={0.5} roughness={0.4} />
        </mesh>
        <group ref={bells}>
          {Array.from({ length: 7 }).map((_, i) => (
            <mesh
              key={i}
              position={[0.2, 0.55 + i * 0.45, 0.4]}
              rotation={[0.35, 0, Math.PI / 2]}
              castShadow
            >
              <cylinderGeometry args={[0.22 - i * 0.012, 0.08, 0.85, 14]} />
              <meshStandardMaterial
                color={color}
                emissive={color}
                emissiveIntensity={0.05}
                metalness={0.88}
                roughness={0.18}
              />
            </mesh>
          ))}
        </group>
      </group>
      <LiveImpact art={art} position={[0.8, 2.2, 0.6]} color="#ffd27a" scale={0.85} />
    </group>
  )
}

/** Mechanical piano / EDM synth keybed. */
function PianoSynth({ mapping }: { mapping: InstrumentMapping }) {
  const keys = useRef<THREE.Group>(null)
  const hammers = useRef<THREE.Group>(null)
  const lights = useRef<THREE.Group>(null)
  const { level, time } = useDrive(mapping)
  const art = useArt(level, { threshold: 0.04, cooldown: 0.09, mode: 'percussive' })
  const activeKey = useRef(0)
  const prevPulse = useRef(0)
  const color = useMemo(
    () => new THREE.Color().setHSL(mapping.hue / 360, 0.45, 0.55),
    [mapping.hue],
  )

  useFrame(() => {
    const a = art.current
    if (a.pulse > 0.75 && prevPulse.current <= 0.75) {
      activeKey.current = (activeKey.current + 1 + Math.floor(a.level * 3)) % 8
    }
    prevPulse.current = a.pulse

    if (keys.current) {
      keys.current.children.forEach((child, i) => {
        const on = i === activeKey.current
        const press = on ? a.strike * 0.08 : a.sustain * 0.015 * Math.sin(time * 2 + i)
        child.position.y = 1.15 - press
        const mat = (child as THREE.Mesh).material as THREE.MeshStandardMaterial
        if (mat) mat.emissiveIntensity = on ? a.pulse * 0.9 + a.sustain * 0.3 : 0.05
      })
    }
    if (hammers.current) {
      hammers.current.children.forEach((child, i) => {
        const on = i === activeKey.current
        child.rotation.x = THREE.MathUtils.lerp(-0.7, 0.15, on ? a.strike : 0)
      })
    }
    if (lights.current) {
      lights.current.children.forEach((child, i) => {
        const mat = (child as THREE.Mesh).material as THREE.MeshStandardMaterial
        const on = i === activeKey.current
        mat.emissiveIntensity = on ? 0.4 + a.sustain * 1.2 : 0.08
      })
    }
  })

  return (
    <group position={mapping.position} scale={mapping.scale}>
      <Pedestal color="#6a6e78" width={1.6} />
      {/* Chassis */}
      <mesh position={[0, 0.7, 0]} castShadow>
        <boxGeometry args={[2.0, 0.7, 0.9]} />
        <meshStandardMaterial color="#2c3038" metalness={0.4} roughness={0.45} />
      </mesh>
      <mesh position={[0, 1.05, -0.15]} castShadow>
        <boxGeometry args={[1.9, 0.35, 0.5]} />
        <meshStandardMaterial color="#1a1d24" metalness={0.35} roughness={0.5} />
      </mesh>

      {/* Keys */}
      <group ref={keys}>
        {Array.from({ length: 8 }).map((_, i) => (
          <mesh
            key={i}
            position={[(i - 3.5) * 0.22, 1.15, 0.22]}
            castShadow
          >
            <boxGeometry args={[0.18, 0.08, 0.55]} />
            <meshStandardMaterial
              color={i % 7 === 2 || i % 7 === 5 ? '#1a1a1a' : '#f2efe8'}
              emissive={color}
              emissiveIntensity={0.05}
              roughness={0.55}
            />
          </mesh>
        ))}
      </group>

      {/* Hammers above */}
      <group ref={hammers} position={[0, 1.55, -0.05]}>
        {Array.from({ length: 8 }).map((_, i) => (
          <group key={i} position={[(i - 3.5) * 0.22, 0, 0]}>
            <mesh position={[0, -0.15, 0.1]} castShadow>
              <boxGeometry args={[0.06, 0.35, 0.06]} />
              <meshStandardMaterial color="#8a7a60" />
            </mesh>
            <mesh position={[0, -0.35, 0.18]}>
              <boxGeometry args={[0.1, 0.08, 0.12]} />
              <meshStandardMaterial color="#3a2a1c" />
            </mesh>
          </group>
        ))}
      </group>

      {/* Synth light bar */}
      <group ref={lights} position={[0, 1.35, -0.32]}>
        {Array.from({ length: 8 }).map((_, i) => (
          <mesh key={i} position={[(i - 3.5) * 0.22, 0, 0]}>
            <boxGeometry args={[0.12, 0.06, 0.06]} />
            <meshStandardMaterial
              color={color}
              emissive={color}
              emissiveIntensity={0.1}
              metalness={0.3}
              roughness={0.4}
            />
          </mesh>
        ))}
      </group>
      <LiveImpact art={art} position={[0, 1.25, 0.4]} color="#c8e0ff" scale={0.7} />
    </group>
  )
}

/** Bowed string machine. */
function StringSection({ mapping }: { mapping: InstrumentMapping }) {
  const bow = useRef<THREE.Group>(null)
  const strings = useRef<THREE.Group>(null)
  const body = useRef<THREE.Group>(null)
  const { level, time } = useDrive(mapping)
  const art = useArt(level, { threshold: 0.04, cooldown: 0.16, mode: 'sustained' })
  const color = useMemo(
    () => new THREE.Color().setHSL(mapping.hue / 360, 0.48, 0.42),
    [mapping.hue],
  )

  useFrame(() => {
    const a = art.current
    if (bow.current) {
      // Bow draws across strings with sustain; accents nudge harder
      const drive = Math.max(0.2, a.sustain)
      const draw = Math.sin(time * (1.2 + drive * 2.5)) * 0.45 * drive
      bow.current.position.x = draw
      bow.current.position.y = 1.55 + a.pulse * 0.04
      bow.current.rotation.z = -0.15 + a.pulse * 0.1
    }
    if (strings.current) {
      strings.current.children.forEach((child, i) => {
        const vib =
          a.sustain * Math.sin(time * (18 + i * 5) + i) * 0.03 * (0.5 + a.sustain)
        child.position.z = 0.32 + vib
      })
    }
    if (body.current) {
      body.current.rotation.y = Math.sin(time * 0.4) * 0.04 * a.sustain
      body.current.scale.setScalar(1 + a.sustain * 0.03)
    }
  })

  return (
    <group position={mapping.position} scale={mapping.scale}>
      <Pedestal color="#7a5a3a" width={1.3} />
      <group ref={body}>
        {/* Resonator */}
        <mesh position={[0, 1.0, 0]} castShadow>
          <boxGeometry args={[0.9, 1.5, 0.45]} />
          <meshStandardMaterial color={color} metalness={0.2} roughness={0.55} />
        </mesh>
        <mesh position={[0, 1.9, 0]} castShadow>
          <boxGeometry args={[0.55, 0.7, 0.3]} />
          <meshStandardMaterial color="#5a3d28" roughness={0.6} />
        </mesh>
        {/* F-hole hints */}
        <mesh position={[-0.18, 1.05, 0.23]}>
          <boxGeometry args={[0.06, 0.35, 0.02]} />
          <meshStandardMaterial color="#1a120c" />
        </mesh>
        <mesh position={[0.18, 1.05, 0.23]}>
          <boxGeometry args={[0.06, 0.35, 0.02]} />
          <meshStandardMaterial color="#1a120c" />
        </mesh>

        <group ref={strings}>
          {[0, 1, 2, 3].map((i) => (
            <mesh key={i} position={[(i - 1.5) * 0.12, 1.45, 0.32]}>
              <cylinderGeometry args={[0.012, 0.012, 1.8, 6]} />
              <meshStandardMaterial color="#d9c89a" metalness={0.75} roughness={0.22} />
            </mesh>
          ))}
        </group>

        {/* Bow */}
        <group ref={bow} position={[0, 1.55, 0.45]}>
          <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.025, 0.025, 1.3, 8]} />
            <meshStandardMaterial color="#3a2a1c" roughness={0.55} />
          </mesh>
          <mesh position={[0, -0.02, 0]} rotation={[0, 0, Math.PI / 2]}>
            <boxGeometry args={[0.01, 1.15, 0.04]} />
            <meshStandardMaterial color="#e8e0d0" roughness={0.7} />
          </mesh>
        </group>
      </group>
      <LiveImpact art={art} position={[0, 1.55, 0.55]} color="#e8d5a8" scale={0.55} />
    </group>
  )
}

function PadBloom({ mapping }: { mapping: InstrumentMapping }) {
  const group = useRef<THREE.Group>(null)
  const { level, time } = useDrive(mapping)
  const art = useArt(level, { threshold: 0.08, cooldown: 0.3, mode: 'sustained' })
  const color = useMemo(
    () => new THREE.Color().setHSL(mapping.hue / 360, 0.4, 0.55),
    [mapping.hue],
  )

  useFrame(() => {
    const a = art.current
    if (!group.current) return
    group.current.rotation.y = time * 0.2
    group.current.children.forEach((child, i) => {
      const pulse = 0.85 + a.sustain * 0.35 + Math.sin(time * 1.5 + i) * 0.04
      child.scale.setScalar(pulse)
      child.position.y = 1.3 + Math.sin(time * 1.2 + i * 0.7) * 0.15 * a.sustain
      const mat = (child as THREE.Mesh).material as THREE.MeshStandardMaterial
      if (mat) mat.emissiveIntensity = 0.12 + a.sustain * 0.7
    })
  })

  return (
    <group position={mapping.position} scale={mapping.scale}>
      <Pedestal color="#6a7a78" width={1.2} />
      <group ref={group}>
        {Array.from({ length: 6 }).map((_, i) => {
          const ang = (i / 6) * Math.PI * 2
          return (
            <mesh key={i} position={[Math.cos(ang) * 0.65, 1.3, Math.sin(ang) * 0.65]}>
              <icosahedronGeometry args={[0.2, 0]} />
              <meshStandardMaterial
                color={color}
                emissive={color}
                emissiveIntensity={0.15}
                metalness={0.25}
                roughness={0.45}
              />
            </mesh>
          )
        })}
      </group>
    </group>
  )
}
