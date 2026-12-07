import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'

/* ------------------------------------------------------------------ */
/*  Geometry: a compression shirt built from elliptical cross-sections */
/* ------------------------------------------------------------------ */

// [height, half-width, half-depth]: waist to collar, in scene units
const PROFILE: [number, number, number][] = [
  [-1.05, 0.6, 0.38],
  [-0.8, 0.59, 0.38],
  [-0.55, 0.6, 0.39],
  [-0.3, 0.64, 0.41],
  [-0.05, 0.71, 0.44],
  [0.2, 0.79, 0.47],
  [0.42, 0.84, 0.47],
  [0.58, 0.8, 0.43],
  [0.7, 0.62, 0.36],
  [0.8, 0.36, 0.26],
  [0.88, 0.23, 0.21],
  [0.97, 0.21, 0.2],
]
const SEG = 64 // points around each ring
const RINGS = 44 // rings from waist to collar

function sampleProfile(y: number): [number, number] {
  for (let i = 0; i < PROFILE.length - 1; i++) {
    const [y0, w0, d0] = PROFILE[i]
    const [y1, w1, d1] = PROFILE[i + 1]
    if (y >= y0 && y <= y1) {
      const t = (y - y0) / (y1 - y0)
      const s = t * t * (3 - 2 * t)
      return [w0 + (w1 - w0) * s, d0 + (d1 - d0) * s]
    }
  }
  const last = PROFILE[PROFILE.length - 1]
  return [last[1], last[2]]
}

/** Point on the torso surface at height y and angle a (a = PI/2 is the chest). */
function torsoPoint(y: number, a: number, out = new THREE.Vector3()) {
  const [w, d] = sampleProfile(y)
  const c = Math.cos(a)
  const s = Math.sin(a)
  // superellipse: squarer than an ellipse, like a ribcage under fabric
  const n = 2.6
  const x = Math.sign(c) * Math.pow(Math.abs(c), 2 / n) * w
  let z = Math.sign(s) * Math.pow(Math.abs(s), 2 / n) * d
  // pectoral volume on the front, scapulae on the back
  const front = Math.max(0, s)
  const back = Math.max(0, -s)
  const pec = Math.exp(-((y - 0.3) ** 2) / 0.02) * Math.exp(-((Math.abs(c) - 0.45) ** 2) / 0.08)
  const scap = Math.exp(-((y - 0.38) ** 2) / 0.03) * Math.exp(-((Math.abs(c) - 0.4) ** 2) / 0.06)
  z += front * pec * 0.07 - back * scap * 0.04
  // abdominal wall flattens slightly under the ribs
  z -= front * Math.exp(-((y + 0.35) ** 2) / 0.08) * 0.02
  return out.set(x, y, z)
}

type Sleeve = { root: THREE.Vector3; tip: THREE.Vector3; r0: number; r1: number }
const SLEEVES: Sleeve[] = [-1, 1].map((side) => ({
  root: new THREE.Vector3(side * 0.74, 0.5, 0),
  tip: new THREE.Vector3(side * 1.12, -0.08, 0.04),
  r0: 0.21,
  r1: 0.15,
}))

function sleevePoint(sl: Sleeve, t: number, a: number, out = new THREE.Vector3()) {
  const axis = new THREE.Vector3().subVectors(sl.tip, sl.root)
  const len = axis.length()
  axis.normalize()
  const ref = Math.abs(axis.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)
  const u = new THREE.Vector3().crossVectors(axis, ref).normalize()
  const v = new THREE.Vector3().crossVectors(axis, u).normalize()
  const r = sl.r0 + (sl.r1 - sl.r0) * t
  // deltoid cap swells near the root
  const cap = 1 + 0.18 * Math.exp(-((t - 0.18) ** 2) / 0.02)
  return out
    .copy(sl.root)
    .addScaledVector(axis, t * len)
    .addScaledVector(u, Math.cos(a) * r * cap)
    .addScaledVector(v, Math.sin(a) * r * cap)
}

/** Builds line segments (rings, meridians, seams) and the fill surface. */
function buildShirt() {
  const lines: number[] = []
  const normals: number[] = []
  const kinds: number[] = [] // 0 = mesh line, 1 = capacitive seam
  const p = new THREE.Vector3()
  const q = new THREE.Vector3()
  const push = (a: THREE.Vector3, b: THREE.Vector3, kind: number, center?: THREE.Vector3) => {
    lines.push(a.x, a.y, a.z, b.x, b.y, b.z)
    for (const v of [a, b]) {
      const n = center ? v.clone().sub(center) : new THREE.Vector3(v.x, 0, v.z)
      n.normalize()
      normals.push(n.x, n.y, n.z)
    }
    kinds.push(kind, kind)
  }
  const y0 = PROFILE[0][0]
  const y1 = PROFILE[PROFILE.length - 1][0]

  // horizontal rings
  for (let r = 0; r <= RINGS; r++) {
    const y = y0 + ((y1 - y0) * r) / RINGS
    for (let i = 0; i < SEG; i++) {
      torsoPoint(y, (i / SEG) * Math.PI * 2, p)
      torsoPoint(y, ((i + 1) / SEG) * Math.PI * 2, q)
      push(p, q, 0)
    }
  }
  // meridians
  const MER = 32
  for (let m = 0; m < MER; m++) {
    const a = (m / MER) * Math.PI * 2
    for (let r = 0; r < RINGS * 2; r++) {
      const ya = y0 + ((y1 - y0) * r) / (RINGS * 2)
      const yb = y0 + ((y1 - y0) * (r + 1)) / (RINGS * 2)
      torsoPoint(ya, a, p)
      torsoPoint(yb, a, q)
      push(p, q, 0)
    }
  }
  // capacitive seams: an X across the chest, a spine seam and side seams (deck slide 1)
  const seam = (fn: (t: number) => [number, number], steps = 80) => {
    for (let i = 0; i < steps; i++) {
      const [ya, aa] = fn(i / steps)
      const [yb, ab] = fn((i + 1) / steps)
      torsoPoint(ya, aa, p)
      torsoPoint(yb, ab, q)
      p.multiplyScalar(1.006)
      q.multiplyScalar(1.006)
      push(p, q, 1)
    }
  }
  seam((t) => [0.55 - t * 1.3, Math.PI / 2 - 0.9 + t * 1.8])
  seam((t) => [0.55 - t * 1.3, Math.PI / 2 + 0.9 - t * 1.8])
  seam((t) => [0.86 - t * 1.9, -Math.PI / 2])
  seam((t) => [0.45 - t * 1.5, 0])
  seam((t) => [0.45 - t * 1.5, Math.PI])

  // sleeves
  for (const sl of SLEEVES) {
    const center = new THREE.Vector3()
    for (let r = 0; r <= 10; r++) {
      const t = r / 10
      center.lerpVectors(sl.root, sl.tip, t)
      for (let i = 0; i < 40; i++) {
        sleevePoint(sl, t, (i / 40) * Math.PI * 2, p)
        sleevePoint(sl, t, ((i + 1) / 40) * Math.PI * 2, q)
        push(p, q, 0, center)
      }
    }
    for (let m = 0; m < 16; m++) {
      const a = (m / 16) * Math.PI * 2
      for (let r = 0; r < 20; r++) {
        const ta = r / 20
        const tb = (r + 1) / 20
        sleevePoint(sl, ta, a, p)
        sleevePoint(sl, tb, a, q)
        center.lerpVectors(sl.root, sl.tip, ta)
        push(p, q, 0, center)
      }
    }
  }

  const lineGeo = new THREE.BufferGeometry()
  lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3))
  lineGeo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  lineGeo.setAttribute('kind', new THREE.Float32BufferAttribute(kinds, 1))

  // fill surface (torso grid + sleeve tubes), slightly inside the lines so it occludes the back
  const fillPos: number[] = []
  const fillIdx: number[] = []
  const grid = (cols: number, rows: number, at: (c: number, r: number) => THREE.Vector3) => {
    const base = fillPos.length / 3
    for (let r = 0; r <= rows; r++)
      for (let c = 0; c <= cols; c++) {
        const v = at(c, r)
        fillPos.push(v.x, v.y, v.z)
      }
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        const a = base + r * (cols + 1) + c
        const b = a + cols + 1
        fillIdx.push(a, b, a + 1, b, b + 1, a + 1)
      }
  }
  grid(SEG, RINGS, (c, r) => torsoPoint(y0 + ((y1 - y0) * r) / RINGS, (c / SEG) * Math.PI * 2).multiplyScalar(0.985))
  for (const sl of SLEEVES) grid(40, 10, (c, r) => sleevePoint(sl, r / 10, (c / 40) * Math.PI * 2).multiplyScalar(0.99))
  const fillGeo = new THREE.BufferGeometry()
  fillGeo.setAttribute('position', new THREE.Float32BufferAttribute(fillPos, 3))
  fillGeo.setIndex(fillIdx)
  fillGeo.computeVertexNormals()

  return { lineGeo, fillGeo }
}

/* ------------------------------------------------------------------ */
/*  Sensor nodes: 8 sEMG channels, 3 IMUs                              */
/* ------------------------------------------------------------------ */

export type Node = { id: string; kind: 'semg' | 'imu'; pos: THREE.Vector3 }

function buildNodes(): Node[] {
  const nodes: Node[] = []
  const at = (y: number, a: number, scale = 1.03) => torsoPoint(y, a).multiplyScalar(scale)
  for (const side of [-1, 1]) {
    const L = side < 0 ? 'L' : 'R'
    nodes.push({ id: `pec-${L}`, kind: 'semg', pos: at(0.28, Math.PI / 2 - side * 0.75) })
    nodes.push({ id: `lat-${L}`, kind: 'semg', pos: at(0.0, side > 0 ? -0.35 : Math.PI + 0.35) })
    nodes.push({ id: `erec-${L}`, kind: 'semg', pos: at(-0.55, -Math.PI / 2 + side * 0.32) })
    nodes.push({ id: `delt-${L}`, kind: 'semg', pos: sleevePoint(SLEEVES[side < 0 ? 0 : 1], 0.2, Math.PI / 2 + 0.3).multiplyScalar(1.03) })
  }
  nodes.push({ id: 'imu-T2', kind: 'imu', pos: at(0.74, -Math.PI / 2, 1.05) })
  nodes.push({ id: 'imu-T12', kind: 'imu', pos: at(0.02, -Math.PI / 2, 1.05) })
  nodes.push({ id: 'imu-L4', kind: 'imu', pos: at(-0.85, -Math.PI / 2, 1.05) })
  return nodes
}

/* ------------------------------------------------------------------ */
/*  Shaders                                                            */
/* ------------------------------------------------------------------ */

const MAX_RIPPLES = 6

const lineVert = /* glsl */ `
  attribute float kind;
  varying vec3 vPos;
  varying float vFacing;
  varying float vKind;
  void main() {
    vPos = position;
    vKind = kind;
    vec3 nView = normalize(normalMatrix * normal);
    vFacing = nView.z;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const lineFrag = /* glsl */ `
  uniform float uTime;
  uniform vec4 uRipples[${MAX_RIPPLES}];
  uniform vec3 uInk;
  uniform vec3 uAccent;
  uniform float uIntro;
  varying vec3 vPos;
  varying float vFacing;
  varying float vKind;
  void main() {
    float face = smoothstep(-0.35, 0.45, vFacing);
    float glow = 0.0;
    for (int i = 0; i < ${MAX_RIPPLES}; i++) {
      vec4 r = uRipples[i];
      float age = uTime - r.w;
      if (age < 0.0 || age > 2.2) continue;
      float d = distance(vPos, r.xyz);
      float front = age * 0.95;
      glow += exp(-pow((d - front) * 10.0, 2.0)) * exp(-age * 1.6);
    }
    // scan line sweeping up the shirt as it loads in
    float scan = exp(-pow((vPos.y - (uIntro * 2.6 - 1.2)) * 9.0, 2.0)) * (1.0 - uIntro * 0.6);
    float reveal = smoothstep(uIntro * 2.6 - 1.25, uIntro * 2.6 - 1.15, vPos.y);
    float base = mix(0.05, 0.3, face);
    vec3 col = uInk;
    float a = base;
    if (vKind > 0.5) { col = uAccent; a = mix(0.18, 0.75, face); }
    col = mix(col, uAccent, clamp(glow * 1.4 + scan, 0.0, 1.0));
    a += glow * mix(0.3, 0.9, face) + scan;
    a *= 1.0 - reveal;
    gl_FragColor = vec4(col, a);
  }
`

const fillVert = /* glsl */ `
  varying vec3 vN;
  varying vec3 vView;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vN = normalize(normalMatrix * normal);
    vView = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`
const fillFrag = /* glsl */ `
  uniform vec3 uBg;
  uniform vec3 uAccent;
  varying vec3 vN;
  varying vec3 vView;
  void main() {
    float rim = pow(1.0 - max(dot(normalize(vN), normalize(vView)), 0.0), 2.4);
    gl_FragColor = vec4(mix(uBg, uAccent * 0.55, rim * 0.55), 1.0);
  }
`

const nodeVert = /* glsl */ `
  attribute float aPulse;
  attribute float aKind;
  attribute float aSeed;
  uniform float uTime;
  uniform float uPx;
  uniform float uIntro;
  varying float vPulse;
  varying float vKind;
  varying float vFacing;
  void main() {
    vPulse = aPulse;
    vKind = aKind;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vec3 n = normalize(normalMatrix * normalize(vec3(position.x, 0.0, position.z)));
    vFacing = n.z;
    float idle = 0.5 + 0.5 * sin(uTime * (aKind > 0.5 ? 1.3 : 2.1) + aSeed * 6.28);
    float size = (aKind > 0.5 ? 46.0 : 40.0) + idle * 10.0 + aPulse * 60.0;
    gl_PointSize = size * uPx * smoothstep(0.55, 0.9, uIntro) * (1.0 / -mv.z) * 3.2;
    gl_Position = projectionMatrix * mv;
  }
`
const nodeFrag = /* glsl */ `
  uniform vec3 uAccent;
  uniform vec3 uWarm;
  varying float vPulse;
  varying float vKind;
  varying float vFacing;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = length(c) * 2.0;
    vec3 col = vKind > 0.5 ? uWarm : uAccent;
    float core = smoothstep(0.32, 0.22, d);
    // IMUs read as square modules, sEMG as round electrodes
    if (vKind > 0.5) core = step(max(abs(c.x), abs(c.y)) * 2.0, 0.3);
    float halo = exp(-d * d * 5.0) * (0.35 + vPulse * 0.9);
    float ring = exp(-pow((d - (0.45 + vPulse * 0.4)) * 14.0, 2.0)) * vPulse;
    float face = smoothstep(-0.3, 0.3, vFacing);
    float a = (core + halo + ring) * mix(0.18, 1.0, face);
    if (a < 0.01) discard;
    gl_FragColor = vec4(mix(col, vec3(1.0), core * 0.5), a);
  }
`

/* ------------------------------------------------------------------ */

type Props = {
  pointer: React.RefObject<{ x: number; y: number }>
  still: boolean
  onNode?: (n: Node | null) => void
}

export default function TorsoScene({ pointer, still, onNode }: Props) {
  const { lineGeo, fillGeo } = useMemo(buildShirt, [])
  const nodes = useMemo(buildNodes, [])
  const group = useRef<THREE.Group>(null)
  const intro = useRef({ v: still ? 1 : 0 })
  const ripples = useMemo(() => Array.from({ length: MAX_RIPPLES }, () => new THREE.Vector4(0, 0, 0, -99)), [])
  const rippleIdx = useRef(0)
  const lastRipple = useRef({ t: -1, p: new THREE.Vector3(99, 99, 99) })
  const { size, viewport } = useThree()

  const accent = useMemo(() => new THREE.Color('#3fd0e6'), [])
  const lineMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: lineVert,
        fragmentShader: lineFrag,
        transparent: true,
        depthWrite: false,
        uniforms: {
          uTime: { value: 0 },
          uRipples: { value: ripples },
          uInk: { value: new THREE.Color('#e8eef4') },
          uAccent: { value: accent },
          uIntro: { value: intro.current.v },
        },
      }),
    [ripples, accent],
  )
  const fillMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: fillVert,
        fragmentShader: fillFrag,
        uniforms: { uBg: { value: new THREE.Color('#070b12') }, uAccent: { value: accent } },
        polygonOffset: true,
        polygonOffsetFactor: 1,
        polygonOffsetUnits: 1,
      }),
    [accent],
  )

  const nodeGeo = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(nodes.flatMap((n) => [n.pos.x, n.pos.y, n.pos.z]), 3))
    g.setAttribute('aPulse', new THREE.Float32BufferAttribute(new Float32Array(nodes.length), 1))
    g.setAttribute('aKind', new THREE.Float32BufferAttribute(nodes.map((n) => (n.kind === 'imu' ? 1 : 0)), 1))
    g.setAttribute('aSeed', new THREE.Float32BufferAttribute(nodes.map((_, i) => (i * 0.618) % 1), 1))
    return g
  }, [nodes])
  const nodeMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: nodeVert,
        fragmentShader: nodeFrag,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
          uPx: { value: 1 },
          uIntro: { value: intro.current.v },
          uAccent: { value: accent },
          uWarm: { value: new THREE.Color('#f2a65a') },
        },
      }),
    [accent],
  )

  useEffect(() => () => {
    lineGeo.dispose()
    fillGeo.dispose()
    nodeGeo.dispose()
    lineMat.dispose()
    fillMat.dispose()
    nodeMat.dispose()
  }, [lineGeo, fillGeo, nodeGeo, lineMat, fillMat, nodeMat])

  const pulses = useRef(new Float32Array(nodes.length))
  const rot = useRef({ x: 0, y: 0 })
  const tmp = useMemo(() => new THREE.Vector3(), [])

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime
    if (!still && intro.current.v < 1) intro.current.v = Math.min(1, intro.current.v + dt / 1.6)
    const ease = 1 - Math.pow(1 - intro.current.v, 3)
    lineMat.uniforms.uTime.value = t
    lineMat.uniforms.uIntro.value = ease
    nodeMat.uniforms.uTime.value = t
    nodeMat.uniforms.uIntro.value = ease
    nodeMat.uniforms.uPx.value = (size.height / 900) * state.viewport.dpr * 1.6

    // pulses decay
    const attr = nodeGeo.getAttribute('aPulse') as THREE.BufferAttribute
    for (let i = 0; i < nodes.length; i++) {
      pulses.current[i] *= Math.pow(0.12, dt)
      attr.setX(i, pulses.current[i])
    }
    attr.needsUpdate = true

    // rotation: idle sway plus a lean toward the pointer
    const g = group.current
    if (g) {
      const p = pointer.current ?? { x: 0, y: 0 }
      const targetY = still ? -0.35 : Math.sin(t * 0.25) * 0.35 + p.x * 0.6 - 0.15
      const targetX = still ? 0.05 : p.y * -0.18 + 0.04
      rot.current.y += (targetY - rot.current.y) * Math.min(1, dt * 3)
      rot.current.x += (targetX - rot.current.x) * Math.min(1, dt * 3)
      g.rotation.set(rot.current.x, rot.current.y, 0)
    }
  })

  const fit = Math.min(viewport.height / 2.45, viewport.width / 2.9)

  const handleMove = (e: ThreeEvent<PointerEvent>) => {
    if (still || !group.current) return
    const local = group.current.worldToLocal(e.point.clone())
    const now = performance.now() / 1000
    const clock = lineMat.uniforms.uTime.value as number
    if (now - lastRipple.current.t < 0.28 && local.distanceTo(lastRipple.current.p) < 0.25) return
    lastRipple.current = { t: now, p: local.clone() }
    const slot = ripples[rippleIdx.current % MAX_RIPPLES]
    slot.set(local.x, local.y, local.z, clock)
    rippleIdx.current++
    // nearest nodes pulse, strongest first
    let best: Node | null = null
    let bestD = Infinity
    nodes.forEach((n, i) => {
      const d = tmp.copy(n.pos).distanceTo(local)
      if (d < 0.55) pulses.current[i] = Math.max(pulses.current[i], 1 - d / 0.55)
      if (d < bestD) {
        bestD = d
        best = n
      }
    })
    onNode?.(bestD < 0.45 ? best : null)
  }

  return (
    <group ref={group} scale={fit} position={[0, -0.02 * fit, 0]}>
      <mesh geometry={fillGeo} material={fillMat} onPointerMove={handleMove} onPointerLeave={() => onNode?.(null)} />
      <lineSegments geometry={lineGeo} material={lineMat} />
      <points geometry={nodeGeo} material={nodeMat} />
    </group>
  )
}
