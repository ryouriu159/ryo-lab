import { Canvas, useFrame, useThree, type ThreeElements } from '@react-three/fiber'
import { useTexture, useGLTF } from '@react-three/drei'
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js'
import { EffectComposer, Bloom, Vignette, ToneMapping } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import { useMemo, useRef, useEffect } from 'react'
import * as THREE from 'three'

/* ------------------------------------------------------------------
   鍛冶場ラボ：金床・炉・鎖・赤い回路のサーバーラック・火の粉・煙
   画像や動画は使わず、すべてコードで組み立てている
------------------------------------------------------------------- */


/* 決まった形を毎回出す乱数 */
function rng(seed: number) {
  let s = seed
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646
}

/* ---------- テクスチャ ---------- */
/* 回路パターン（サーバーラックの発光面） */
function useCircuitTexture(seed: number) {
  return useMemo(() => {
    const W = 256, H = 512
    const c = document.createElement('canvas')
    c.width = W
    c.height = H
    const g = c.getContext('2d')!
    g.fillStyle = '#000'
    g.fillRect(0, 0, W, H)
    const r = rng(seed)
    g.lineCap = 'round'
    for (let i = 0; i < 34; i++) {
      let x = Math.round(r() * 10) * 24 + 8
      let y = Math.round(r() * 20) * 24 + 8
      const w = r() < 0.25 ? 4 : 2
      g.strokeStyle = `rgba(255,${30 + r() * 40},${30 + r() * 20},${0.55 + r() * 0.45})`
      g.lineWidth = w
      g.beginPath()
      g.moveTo(x, y)
      for (let k = 0; k < 4 + r() * 5; k++) {
        const len = 24 * (1 + Math.floor(r() * 4))
        const dir = Math.floor(r() * 4)
        if (dir === 0) x += len
        else if (dir === 1) y += len
        else if (dir === 2) { x += len * 0.7; y += len * 0.7 }
        else y -= len
        g.lineTo(x, y)
      }
      g.stroke()
      g.fillStyle = g.strokeStyle
      g.beginPath()
      g.arc(x, y, w * 2, 0, 7)
      g.fill()
    }
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [seed])
}


/* ---------- 写真ベースのPBR素材（Poly Haven, CC0） ---------- */
const TEX = import.meta.env.BASE_URL + 'tex/'
type PBR = { map: THREE.Texture; normalMap: THREE.Texture; roughnessMap: THREE.Texture; aoMap: THREE.Texture }
function usePBR(name: 'iron' | 'plate' | 'brick' | 'wall' | 'floor' | 'wood', rx = 1, ry = rx): PBR {
  const t = useTexture({
    map: `${TEX}${name}_diff.webp`,
    normalMap: `${TEX}${name}_nor.webp`,
    roughnessMap: `${TEX}${name}_rough.webp`,
    aoMap: `${TEX}${name}_ao.webp`,
  })
  return useMemo(() => {
    const out = {} as PBR
    for (const k of Object.keys(t) as (keyof PBR)[]) {
      const c = t[k].clone()
      c.wrapS = c.wrapT = THREE.RepeatWrapping
      c.repeat.set(rx, ry)
      c.anisotropy = 8
      c.colorSpace = k === 'map' ? THREE.SRGBColorSpace : THREE.NoColorSpace
      c.needsUpdate = true
      out[k] = c
    }
    return out
  }, [t, rx, ry])
}

/* ---------- 金床（側面の輪郭を押し出し） ---------- */
function Anvil(props: ThreeElements['group']) {
  const geo = useMemo(() => {
    const s = new THREE.Shape()
    // 左がホーン、右がヒール。単位はおおよそメートル
    s.moveTo(-1.15, 0.78)
    s.quadraticCurveTo(-0.7, 0.9, -0.42, 0.92)
    s.lineTo(0.62, 0.92)
    s.lineTo(0.66, 0.72)
    s.lineTo(0.42, 0.7)
    s.quadraticCurveTo(0.2, 0.62, 0.2, 0.46)
    s.lineTo(0.2, 0.3)
    s.quadraticCurveTo(0.22, 0.14, 0.5, 0.08)
    s.lineTo(0.5, 0)
    s.lineTo(-0.5, 0)
    s.lineTo(-0.5, 0.08)
    s.quadraticCurveTo(-0.22, 0.14, -0.2, 0.3)
    s.lineTo(-0.2, 0.46)
    s.quadraticCurveTo(-0.24, 0.66, -0.5, 0.7)
    s.quadraticCurveTo(-0.85, 0.74, -1.15, 0.78)
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.34, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 2, curveSegments: 14 })
    g.translate(0, 0, -0.17)
    g.computeVertexNormals()
    return g
  }, [])
  const iron = usePBR('iron', 0.9)
  const wood = usePBR('wood', 1, 1)
  return (
    <group {...props}>
      <mesh geometry={geo} castShadow receiveShadow>
        <meshStandardMaterial {...iron} color="#8a817a" metalness={0.85} roughness={1} normalScale={new THREE.Vector2(1.2, 1.2)} />
      </mesh>
      {/* 木の台 */}
      <mesh position={[0, -0.35, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.42, 0.48, 0.7, 14]} />
        <meshStandardMaterial {...wood} color="#6b5444" roughness={1} />
      </mesh>
    </group>
  )
}

/* ---------- 炉（口が光り、炎がゆらぐ） ---------- */
function Furnace({ position, scale = 1, seed = 1 }: { position: [number, number, number]; scale?: number; seed?: number }) {
  const light = useRef<THREE.PointLight>(null!)
  const mouth = useRef<THREE.MeshStandardMaterial>(null!)
  const brick = usePBR('brick', 1.4, 1.4)
  const plateF = usePBR('plate', 1, 1)
  const fire = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 128
    c.height = 96
    const g = c.getContext('2d')!
    const gr = g.createLinearGradient(0, 96, 0, 0)
    gr.addColorStop(0, '#ffd27a')
    gr.addColorStop(0.35, '#ff7a1f')
    gr.addColorStop(0.8, '#9a1a10')
    gr.addColorStop(1, '#2a0604')
    g.fillStyle = gr
    g.fillRect(0, 0, 128, 96)
    // 鉄の格子
    g.fillStyle = '#0d0907'
    for (let x = 10; x < 128; x += 22) g.fillRect(x, 0, 5, 96)
    g.fillRect(0, 0, 128, 7)
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime + seed
    const f = 0.82 + Math.sin(t * 7.3) * 0.06 + Math.sin(t * 13.1) * 0.05 + Math.sin(t * 2.1) * 0.07
    light.current.intensity = 26 * f * scale
    mouth.current.emissiveIntensity = 3.2 * f
  })
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 1.1, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.2, 2.2, 1.6]} />
        <meshStandardMaterial {...brick} color="#a08070" roughness={1} />
      </mesh>
      {/* フード */}
      <mesh position={[0, 2.75, 0]}>
        <cylinderGeometry args={[0.35, 1.25, 1.1, 4, 1, true]} />
        <meshStandardMaterial {...plateF} color="#6a6058" metalness={0.8} roughness={1} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 5, 0]}>
        <cylinderGeometry args={[0.3, 0.3, 3.4, 10]} />
        <meshStandardMaterial {...plateF} color="#5a524c" metalness={0.85} roughness={1} />
      </mesh>
      {/* 炉口 */}
      <mesh position={[0, 0.95, 0.81]}>
        <planeGeometry args={[1.2, 0.8]} />
        <meshStandardMaterial ref={mouth} color="#000" emissive="#ffffff" emissiveMap={fire} emissiveIntensity={3} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.95, 0.805]}>
        <planeGeometry args={[1.4, 1]} />
        <meshBasicMaterial color="#120c08" />
      </mesh>
      <pointLight ref={light} position={[0, 1, 1.6]} color="#ff6a28" distance={9} decay={1.6} castShadow={false} />
    </group>
  )
}

/* ---------- サーバーラック（赤い回路が脈打つ） ---------- */
function Rack({ position, rotationY = 0, seed = 1, h = 3.6 }: { position: [number, number, number]; rotationY?: number; seed?: number; h?: number }) {
  const circuit = useCircuitTexture(seed)
  const plate = usePBR('plate', 0.6, 2)
  const mat = useRef<THREE.MeshStandardMaterial>(null!)
  const leds = useMemo(() => {
    const r = rng(seed + 99)
    return Array.from({ length: 22 }, (_, i) => ({ y: 0.25 + i * (h - 0.5) / 22, x: -0.32 + r() * 0.1, on: r() }))
  }, [seed, h])
  useFrame(({ clock }) => {
    mat.current.emissiveIntensity = 1.6 + Math.sin(clock.elapsedTime * 1.3 + seed) * 0.5
  })
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.9, h, 1]} />
        <meshStandardMaterial {...plate} color="#3a3634" metalness={0.85} roughness={0.9} />
      </mesh>
      <mesh position={[0, h / 2, 0.505]}>
        <planeGeometry args={[0.78, h - 0.16]} />
        <meshStandardMaterial ref={mat} color="#0b0909" emissive="#ff2a3a" emissiveMap={circuit} emissiveIntensity={1.8} roughness={0.35} metalness={0.6} toneMapped={false} />
      </mesh>
      {leds.map((l, i) => (
        <mesh key={i} position={[l.x, l.y, 0.51]}>
          <planeGeometry args={[0.025, 0.012]} />
          <meshBasicMaterial color={l.on > 0.4 ? '#ff3a2a' : '#3a1210'} toneMapped={false} />
        </mesh>
      ))}
    </group>
  )
}

/* ---------- 吊り下がる鎖（輪をインスタンスで並べる） ---------- */
function Chains() {
  const ref = useRef<THREE.InstancedMesh>(null!)
  const chains = useMemo(() => {
    const r = rng(42)
    return Array.from({ length: 9 }, () => ({
      x: -9 + r() * 18,
      z: -6 + r() * 7,
      len: 10 + Math.floor(r() * 14),
      ph: r() * 6,
      sag: r() < 0.3,
    }))
  }, [])
  const total = chains.reduce((a, c) => a + c.len, 0)
  const m = useMemo(() => new THREE.Object3D(), [])
  useFrame(({ clock }) => {
    let i = 0
    const t = clock.elapsedTime
    for (const c of chains) {
      const sway = Math.sin(t * 0.5 + c.ph) * 0.03
      for (let k = 0; k < c.len; k++) {
        const y = 8.3 - k * 0.22
        m.position.set(c.x + sway * k, y, c.z)
        m.rotation.set(Math.PI / 2, k % 2 ? Math.PI / 2 : 0, sway)
        m.updateMatrix()
        ref.current.setMatrixAt(i++, m.matrix)
      }
    }
    ref.current.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, total]} castShadow>
      <torusGeometry args={[0.1, 0.026, 6, 12]} />
      <meshStandardMaterial color="#5a504a" roughness={0.45} metalness={0.95} />
    </instancedMesh>
  )
}

/* ---------- 建物（床・壁・梁・柱） ---------- */
function Hall() {
  const floor = usePBR('floor', 10, 10)
  const wall = usePBR('wall', 9, 2.2)
  const beam = usePBR('plate', 0.4, 4)
  const beams = useMemo(() => [-8, -4, 0, 4, 8], [])
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[60, 60]} />
        <meshStandardMaterial {...floor} color="#6e625a" roughness={1} metalness={0.15} />
      </mesh>
      <mesh position={[0, 6, -9]} receiveShadow>
        <planeGeometry args={[60, 14]} />
        <meshStandardMaterial {...wall} color="#5a4238" roughness={1} />
      </mesh>
      {beams.map((x) => (
        <group key={x}>
          <mesh position={[x * 1.4, 4.5, -8.4]} castShadow>
            <boxGeometry args={[0.5, 9, 0.5]} />
            <meshStandardMaterial {...beam} color="#4a4440" roughness={1} metalness={0.8} />
          </mesh>
          <mesh position={[x * 1.4, 8.2, -2]} rotation={[0, 0, 0]}>
            <boxGeometry args={[0.35, 0.45, 16]} />
            <meshStandardMaterial {...beam} color="#4a4440" roughness={1} metalness={0.8} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 8.6, -2]}>
        <boxGeometry args={[30, 0.4, 0.4]} />
        <meshStandardMaterial {...beam} color="#4a4440" roughness={1} metalness={0.8} />
      </mesh>
      {/* 斜めの梁 */}
      <mesh position={[-6, 6.5, -6]} rotation={[0, 0, 0.6]}>
        <boxGeometry args={[0.3, 5, 0.3]} />
        <meshStandardMaterial {...beam} color="#4a4440" roughness={1} metalness={0.8} />
      </mesh>
      <mesh position={[6, 6.5, -6]} rotation={[0, 0, -0.6]}>
        <boxGeometry args={[0.3, 5, 0.3]} />
        <meshStandardMaterial {...beam} color="#4a4440" roughness={1} metalness={0.8} />
      </mesh>
      {/* 樽（左の手前、画面の端に半分だけ） */}
      <mesh position={[-7.2, 0.6, 3.2]} castShadow>
        <cylinderGeometry args={[0.55, 0.6, 1.2, 18]} />
        <meshStandardMaterial {...beam} color="#4a3f38" roughness={1} metalness={0.7} />
      </mesh>
    </group>
  )
}

/* ---------- 火の粉 ---------- */
function Embers({ count }: { count: number }) {
  const ref = useRef<THREE.Points>(null!)
  const { positions, speeds, phases } = useMemo(() => {
    const r = rng(9)
    const positions = new Float32Array(count * 3)
    const speeds = new Float32Array(count)
    const phases = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      // 炉の近くに多め
      const nearFurnace = r() < 0.55
      positions[i * 3] = nearFurnace ? (r() < 0.5 ? -4 : 3) + (r() - 0.5) * 3 : (r() - 0.5) * 18
      positions[i * 3 + 1] = r() * 8
      positions[i * 3 + 2] = -6 + r() * 10
      speeds[i] = 0.25 + r() * 0.7
      phases[i] = r() * 10
    }
    return { positions, speeds, phases }
  }, [count])
  const sprite = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 64
    const g = c.getContext('2d')!
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32)
    gr.addColorStop(0, 'rgba(255,240,200,1)')
    gr.addColorStop(0.25, 'rgba(255,179,71,.9)')
    gr.addColorStop(0.6, 'rgba(255,90,31,.35)')
    gr.addColorStop(1, 'rgba(255,90,31,0)')
    g.fillStyle = gr
    g.fillRect(0, 0, 64, 64)
    return new THREE.CanvasTexture(c)
  }, [])
  useFrame((_, dt) => {
    const p = ref.current.geometry.attributes.position as THREE.BufferAttribute
    const a = p.array as Float32Array
    const t = performance.now() / 1000
    for (let i = 0; i < count; i++) {
      a[i * 3 + 1] += speeds[i] * dt
      a[i * 3] += Math.sin(t * 0.8 + phases[i]) * dt * 0.25
      if (a[i * 3 + 1] > 8.5) {
        a[i * 3 + 1] = 0.4
      }
    }
    p.needsUpdate = true
  })
  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial map={sprite} size={0.09} sizeAttenuation transparent depthWrite={false} blending={THREE.AdditiveBlending} color="#ffb347" toneMapped={false} />
    </points>
  )
}

/* ---------- 煙（ゆっくり流れる半透明の板） ---------- */
function Smoke() {
  const tex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 256
    const g = c.getContext('2d')!
    const r = rng(5)
    for (let i = 0; i < 40; i++) {
      const x = 40 + r() * 176, y = 60 + r() * 136, rad = 30 + r() * 60
      const gr = g.createRadialGradient(x, y, 0, x, y, rad)
      gr.addColorStop(0, 'rgba(200,170,150,.035)')
      gr.addColorStop(1, 'rgba(200,170,150,0)')
      g.fillStyle = gr
      g.fillRect(0, 0, 256, 256)
    }
    return new THREE.CanvasTexture(c)
  }, [])
  const group = useRef<THREE.Group>(null!)
  const puffs = useMemo(() => {
    const r = rng(77)
    return Array.from({ length: 10 }, () => ({ x: (r() - 0.5) * 16, y: 1.5 + r() * 4, z: -5 + r() * 6, s: 4 + r() * 5, sp: 0.05 + r() * 0.1, ph: r() * 6 }))
  }, [])
  useFrame(({ clock }) => {
    group.current.children.forEach((m, i) => {
      const p = puffs[i]
      m.position.x = p.x + Math.sin(clock.elapsedTime * p.sp + p.ph) * 1.5
      m.rotation.z = clock.elapsedTime * p.sp * 0.3 + p.ph
    })
  })
  return (
    <group ref={group}>
      {puffs.map((p, i) => (
        <mesh key={i} position={[p.x, p.y, p.z]}>
          <planeGeometry args={[p.s, p.s]} />
          <meshBasicMaterial map={tex} transparent depthWrite={false} color="#c08870" opacity={0.55} />
        </mesh>
      ))}
    </group>
  )
}


/* ---------- 環境光の映り込み（金属が真っ黒にならないように。外部ファイル不要） ---------- */
function Env() {
  const { gl, scene, invalidate } = useThree()
  useEffect(() => {
    let tex: THREE.Texture | null = null
    const pm = new THREE.PMREMGenerator(gl)
    // Poly Haven「abandoned_workshop」(CC0) の360°写真を映り込みに使う
    new RGBELoader().load(import.meta.env.BASE_URL + 'hdr/workshop_1k.hdr', (hdr) => {
      tex = pm.fromEquirectangular(hdr).texture
      hdr.dispose()
      scene.environment = tex
      scene.environmentIntensity = 0.32
      scene.environmentRotation.set(0, 1.2, 0)
      invalidate()
    })
    return () => { tex?.dispose(); pm.dispose() }
  }, [gl, scene, invalidate])
  return null
}

/* ---------- 金床の上の赤熱した鉄 ---------- */
function HotIron({ position }: { position: [number, number, number] }) {
  const light = useRef<THREE.PointLight>(null!)
  useFrame(({ clock }) => {
    light.current.intensity = 5 + Math.sin(clock.elapsedTime * 3.1) * 0.8
  })
  return (
    <group position={position}>
      <mesh rotation={[0, 0.3, 0]}>
        <boxGeometry args={[0.7, 0.05, 0.07]} />
        <meshStandardMaterial color="#ff8a3a" emissive="#ff5a1f" emissiveIntensity={4} toneMapped={false} />
      </mesh>
      <pointLight ref={light} color="#ff6a28" distance={3} decay={1.5} position={[0, 0.25, 0]} />
    </group>
  )
}


/* ---------- Poly Haven の3Dモデル（CC0） ---------- */
const M = import.meta.env.BASE_URL + 'models/'
type ModelName = 'barrel_03' | 'barrel_stove' | 'cross_pein_hammer' | 'hanging_industrial_lamp' | 'metal_tool_chest' | 'metal_trash_can' | 'modular_electric_cables' | 'modular_industrial_pipes_01' | 'pipe_wrench' | 'rusted_wheel_rim_01' | 'sledgehammer_01' | 'tongue_groove_pliers' | 'wooden_bucket_01' | 'wooden_crate_02' | 'worn_metal_rack'
function Model({ name, tint, ...props }: { name: ModelName; tint?: string } & ThreeElements['group']) {
  const { scene } = useGLTF(M + name + '.glb', false, true)
  const obj = useMemo(() => {
    const c = scene.clone(true)
    c.traverse((o) => {
      const m = o as THREE.Mesh
      if (m.isMesh) {
        m.castShadow = true
        m.receiveShadow = true
        if (tint) {
          const mat = (m.material as THREE.MeshStandardMaterial).clone()
          mat.color.multiply(new THREE.Color(tint))
          m.material = mat
        }
      }
    })
    return c
  }, [scene, tint])
  return (
    <group {...props}>
      <primitive object={obj} />
    </group>
  )
}

/* 吊り下げランプ：電球の光＋下向きの光の筋 */
function HangingLamp({ position, intensity = 22 }: { position: [number, number, number]; intensity?: number }) {
  const target = useMemo(() => new THREE.Object3D(), [])
  return (
    <group position={position}>
      <Model name="hanging_industrial_lamp" scale={2} />
      <mesh position={[0, -2.62, 0]}>
        <sphereGeometry args={[0.12, 16, 12]} />
        <meshBasicMaterial color="#ffd9a8" toneMapped={false} />
      </mesh>
      <primitive object={target} position={[0, -10, 0]} />
      <spotLight position={[0, -2.6, 0]} target={target} angle={0.6} penumbra={0.8} intensity={intensity} color="#ffcf9a" distance={12} decay={1.5} castShadow shadow-mapSize={[512, 512]} shadow-bias={-0.0005} />
      <LightCone position={[0, -2.65, 0]} height={6} radius={2.6} color="#ffbe86" opacity={0.07} />
    </group>
  )
}

/* 光の筋（上が濃く、下と縁に向かって薄くなる円錐） */
function LightCone({ height, radius, color, opacity, ...props }: { height: number; radius: number; color: string; opacity: number } & ThreeElements['group']) {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: { uColor: { value: new THREE.Color(color) }, uOpacity: { value: opacity } },
        vertexShader: `varying float vY; varying vec3 vN; varying vec3 vV;
          void main(){ vY = uv.y; vec4 mv = modelViewMatrix * vec4(position,1.); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
        fragmentShader: `uniform vec3 uColor; uniform float uOpacity; varying float vY; varying vec3 vN; varying vec3 vV;
          void main(){ float edge = pow(abs(dot(vN, vV)), 1.6); float fall = pow(vY, 1.8); gl_FragColor = vec4(uColor, uOpacity * edge * fall); }`,
      }),
    [color, opacity],
  )
  return (
    <group {...props}>
      <mesh position={[0, -height / 2, 0]} material={mat}>
        <cylinderGeometry args={[0.12, radius, height, 32, 1, true]} />
      </mesh>
    </group>
  )
}

/* 炉口まわりの光のにじみ */
function Glow({ position, size = 3, color = '#ff6a28', opacity = 0.55 }: { position: [number, number, number]; size?: number; color?: string; opacity?: number }) {
  const tex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 128
    const g = c.getContext('2d')!
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64)
    gr.addColorStop(0, 'rgba(255,255,255,1)')
    gr.addColorStop(0.3, 'rgba(255,255,255,.35)')
    gr.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = gr
    g.fillRect(0, 0, 128, 128)
    return new THREE.CanvasTexture(c)
  }, [])
  return (
    <sprite position={position} scale={[size, size, 1]}>
      <spriteMaterial map={tex} color={color} opacity={opacity} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
    </sprite>
  )
}

/* 工房の小物をまとめて配置 */
function Props() {
  return (
    <group>
      {/* 左手前：樽・桶・木箱 */}
      <Model name="barrel_03" position={[-6.3, 0, 2.6]} scale={2} rotation={[0, 0.6, 0]} />
      <Model name="wooden_bucket_01" position={[-4.9, 0, 3.6]} scale={2} rotation={[0, 1.2, 0]} />
      <Model name="wooden_crate_02" position={[-7.4, 0, 0.6]} scale={2} rotation={[0, 0.3, 0]} />
      <Model name="wooden_crate_02" position={[-7.3, 0.92, 0.7]} scale={2} rotation={[0, -0.15, 0]} />
      {/* 左奥：金属棚と工具箱 */}
      <Model name="worn_metal_rack" position={[-4.2, 0, -7.6]} scale={2.1} rotation={[0, 0.1, 0]} />
      <Model name="metal_tool_chest" tint="#7a5a52" position={[-2.3, 0, -7.4]} scale={2} rotation={[0, -0.2, 0]} />
      <Model name="rusted_wheel_rim_01" position={[-0.9, 0.42, -8.5]} scale={2} rotation={[0.1, 0.2, 0]} />
      {/* 金床まわりの道具 */}
      <Model name="cross_pein_hammer" position={[-3.0, 1.73, 0.3]} scale={2} rotation={[-Math.PI / 2, 0, 0.5]} />
      <Model name="sledgehammer_01" tint="#6a5444" position={[-1.9, 0.08, 1.4]} scale={2} rotation={[0, 0, Math.PI / 2 - 0.05]} />
      <Model name="tongue_groove_pliers" position={[3.55, 1.73, 0.25]} scale={2.4} rotation={[0, -0.9, 0]} />
      <Model name="pipe_wrench" position={[1.7, 0.06, 2.4]} scale={2} rotation={[Math.PI / 2, 0, 1.1]} />
      {/* 右：ドラム缶ストーブ */}
      <Model name="barrel_stove" position={[-1.2, 0, -5.6]} scale={2} rotation={[0, -0.4, 0]} />
      {/* 奥の壁：配管と電線 */}
      <Model name="modular_industrial_pipes_01" position={[-1.2, 3.2, -8.7]} scale={2.2} />
      <Model name="modular_industrial_pipes_01" position={[1.9, 3.2, -8.7]} scale={2.2} rotation={[0, 0, Math.PI]} />
      <Model name="modular_electric_cables" position={[4.6, 2.2, -8.75]} scale={2.2} />
      <Model name="modular_electric_cables" position={[4.6, 3.6, -8.75]} scale={2.2} />
    </group>
  )
}

/* ---------- カメラ：ゆっくり前進＋マウスの視差 ---------- */
function CameraRig({ reduced, mobile }: { reduced: boolean; mobile: boolean }) {
  const { camera } = useThree()
  useEffect(() => {
    const c = camera as THREE.PerspectiveCamera
    c.fov = mobile ? 70 : 42
    c.updateProjectionMatrix()
  }, [camera, mobile])
  const mouse = useRef({ x: 0, y: 0 })
  useEffect(() => {
    const on = (e: PointerEvent) => {
      mouse.current.x = e.clientX / innerWidth - 0.5
      mouse.current.y = e.clientY / innerHeight - 0.5
    }
    addEventListener('pointermove', on)
    return () => removeEventListener('pointermove', on)
  }, [])
  const cur = useRef({ x: 0, y: 0 })
  useFrame(({ clock }) => {
    const t = reduced ? 0 : clock.elapsedTime
    // 10秒周期で前後にゆっくり（ループの継ぎ目が出ないよう余弦）
    const dolly = (1 - Math.cos((t / 20) * Math.PI * 2)) * 0.5
    cur.current.x += (mouse.current.x - cur.current.x) * 0.04
    cur.current.y += (mouse.current.y - cur.current.y) * 0.04
    const px = reduced ? 0 : cur.current.x
    const py = reduced ? 0 : cur.current.y
    camera.position.set(px * 0.35, 2.75 - py * 0.18, 9.6 - dolly * 1.4)
    camera.lookAt(px * 0.1, 2.0, -4)
  })
  return null
}

export default function ForgeScene({ reduced = false, mobile = false }: { reduced?: boolean; mobile?: boolean }) {
  return (
    <Canvas
      shadows={!mobile}
      dpr={[1, mobile ? 1.5 : 2]}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      camera={{ fov: 42, position: [0, 2, 9], near: 0.1, far: 80 }}
      frameloop={reduced ? 'demand' : 'always'}
    >
      <color attach="background" args={['#070606']} />
      <fog attach="fog" args={['#0a0605', 7, 24]} />
      <ambientLight intensity={0.12} color="#ffdcc8" />
      {/* 上からのスポット（中央を照らす） */}
      {/* 背後からの赤いリムライト */}
      <pointLight position={[0, 3.5, -7]} color="#b3122e" intensity={40} distance={18} decay={1.4} />
      <pointLight position={[7, 2.5, 0]} color="#ff2a3a" intensity={14} distance={9} decay={1.6} />

      <Env />
      <Hall />
      <Chains />
      <Furnace position={[-7.4, 0, -5.8]} seed={1} />
      <Furnace position={[2.4, 0, -6.6]} scale={1.15} seed={4} />
      <Anvil position={[-3.3, 0.7, 0.2]} rotation={[0, 0.35, 0]} scale={1.05} />
      <Anvil position={[3.2, 0.7, 0.0]} rotation={[0, -0.4, 0]} scale={1.05} />
      <pointLight position={[-3.6, 1.6, -1.4]} color="#ff3a2a" intensity={9} distance={4} decay={1.5} />
      <pointLight position={[3.6, 1.6, -1.4]} color="#ff3a2a" intensity={9} distance={4} decay={1.5} />
      <HotIron position={[3.05, 1.72, 0.05]} />
      <Rack position={[5.2, 0, -1.6]} rotationY={-0.6} seed={11} />
      <Rack position={[6.0, 0, -2.8]} rotationY={-0.6} seed={12} h={4} />
      <Rack position={[6.8, 0, -4.0]} rotationY={-0.6} seed={13} />
      <Props />
      <HangingLamp position={[-3.3, 8.5, 0.4]} />
      <HangingLamp position={[3.2, 8.5, 0.2]} />
      <HangingLamp position={[0, 8.5, -4.6]} intensity={14} />
      <Glow position={[-7.4, 0.95, -4.9]} size={3.4} />
      <Glow position={[2.4, 1.1, -5.6]} size={3.8} />
      <pointLight position={[-1.2, 1.2, -4.8]} color="#ff6a28" intensity={6} distance={4} decay={1.6} />
      <Glow position={[-1.2, 1.1, -5.2]} size={1.6} opacity={0.35} />
      <Smoke />
      <Embers count={mobile ? 150 : 400} />
      <CameraRig reduced={reduced} mobile={mobile} />

      <EffectComposer multisampling={0}>
        <Bloom intensity={1.1} luminanceThreshold={0.6} luminanceSmoothing={0.3} mipmapBlur />
        <Vignette offset={0.25} darkness={0.85} />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      </EffectComposer>
    </Canvas>
  )
}
