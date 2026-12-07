import { useEffect, useRef, useState } from 'react'
import { beats } from '../data/content'
import { gsap, ScrollTrigger, semgSample, usePhone, useReducedMotion } from '../lib/motion'

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a))
  return t * t * (3 - 2 * t)
}
const lerp = (a: number, b: number, t: number) => a + (b - a) * t

// heat scale: idle navy, cyan, amber (no violet anywhere)
const HEAT = [
  [27, 42, 58],
  [63, 208, 230],
  [242, 166, 90],
]
function heat(v: number) {
  const x = clamp(v) * 2
  const i = Math.min(1, Math.floor(x))
  const t = x - i
  const c = HEAT[i].map((ch, k) => Math.round(lerp(ch, HEAT[i + 1][k], t)))
  return `rgb(${c[0]} ${c[1]} ${c[2]})`
}

const REPS = 5
const TRACES = [
  { key: 'quad', name: 'Quadriceps', seed: 0.3 },
  { key: 'glute', name: 'Gluteus maximus', seed: 1.9 },
  { key: 'erec', name: 'Erector spinae', seed: 3.4 },
] as const

/** Side-view squat rig. depth 0 = standing, 1 = bottom of the squat. */
function rig(depth: number) {
  const d = depth
  const rad = Math.PI / 180
  const ankle = { x: 196, y: 452 }
  const shankA = 32 * d * rad
  const knee = { x: ankle.x + Math.sin(shankA) * 92, y: ankle.y - Math.cos(shankA) * 92 }
  const thighA = 92 * d * rad
  const hip = { x: knee.x - Math.sin(thighA + shankA * 0.1) * 98, y: knee.y - Math.cos(thighA) * 98 }
  const leanA = (6 + 40 * d) * rad
  const shoulder = { x: hip.x + Math.sin(leanA) * 126, y: hip.y - Math.cos(leanA) * 126 }
  const head = { x: shoulder.x + Math.sin(leanA) * 30, y: shoulder.y - Math.cos(leanA) * 30 }
  const bar = { x: shoulder.x - Math.cos(leanA) * 6, y: shoulder.y + Math.sin(leanA) * 2 - 6 }
  const elbow = { x: shoulder.x - 22, y: shoulder.y + 34 }
  const hand = { x: bar.x + 22, y: bar.y + 2 }
  return { ankle, knee, hip, shoulder, head, bar, elbow, hand, lean: leanA }
}

export default function TelemetryScroll() {
  const reducedMotion = useReducedMotion()
  const phone = usePhone()
  // phones and reduced motion get the finished state with every beat listed, no pin
  const reduced = reducedMotion || phone
  const section = useRef<HTMLElement>(null)
  const svg = useRef<SVGSVGElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const progress = useRef(0)
  const [beat, setBeat] = useState(0)
  useEffect(() => {
    if (reduced) {
      progress.current = 1
      setBeat(beats.length - 1)
    }
  }, [reduced])
  const repsEl = useRef<HTMLSpanElement>(null)
  const formEl = useRef<HTMLSpanElement>(null)
  const peakEl = useRef<HTMLSpanElement>(null)
  const barEl = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = section.current
    if (!el) return
    const ctx = gsap.context(() => {
      if (!reduced) {
        ScrollTrigger.create({
          trigger: el,
          start: 'top top',
          end: () => `+=${window.innerHeight * 3}`,
          pin: true,
          scrub: true,
          anticipatePin: 1,
          onUpdate: (self) => {
            progress.current = self.progress
            const b = Math.min(beats.length - 1, Math.floor(self.progress * beats.length * 0.999))
            setBeat((prev) => (prev === b ? prev : b))
            if (barEl.current) barEl.current.style.transform = `scaleX(${self.progress})`
          },
        })
      }
    }, el)
    return () => ctx.revert()
  }, [reduced])

  // Frame loop: figure pose, heat, traces and counters from scroll progress (and time for the trace).
  useEffect(() => {
    const s = svg.current!
    const c = canvas.current!
    const g = c.getContext('2d')!
    const q = (sel: string) => s.querySelector(sel) as SVGElement
    const limbs = {
      shank: q('[data-l=shank]'),
      thigh: q('[data-l=thigh]'),
      torso: q('[data-l=torso]'),
      upper: q('[data-l=upper]'),
      fore: q('[data-l=fore]'),
      head: q('[data-l=head]'),
      bar: q('[data-l=bar]'),
      plate: q('[data-l=plate]'),
      mQuad: q('[data-m=quad]'),
      mGlute: q('[data-m=glute]'),
      mErec: q('[data-m=erec]'),
      mCalf: q('[data-m=calf]'),
      jKnee: q('[data-j=knee]'),
      jHip: q('[data-j=hip]'),
      jSpine: q('[data-j=spine]'),
      angle: q('[data-l=angle]'),
    }
    const history = TRACES.map(() => new Float32Array(240))
    let head = 0
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const resize = () => {
      c.width = c.clientWidth * dpr
      c.height = c.clientHeight * dpr
    }
    resize()
    window.addEventListener('resize', resize)
    let lastT = 0
    let visible = true
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting))
    io.observe(c)

    const line = (el: SVGElement, a: { x: number; y: number }, b: { x: number; y: number }) => {
      el.setAttribute('x1', a.x.toFixed(1))
      el.setAttribute('y1', a.y.toFixed(1))
      el.setAttribute('x2', b.x.toFixed(1))
      el.setAttribute('y2', b.y.toFixed(1))
    }

    const frame = (time: number) => {
      if (!visible) return
      const p = progress.current
      // active from beat 3 on; reps run across the last half of the pin
      const active = smooth(0.62, 0.78, p)
      const repT = clamp((p - 0.48) / 0.5) * (REPS + 0.5)
      const phase = repT % 1
      const depth = reduced ? 0.55 : (0.5 - 0.5 * Math.cos(phase * Math.PI * 2)) * smooth(0.48, 0.56, p)
      const r = rig(depth)
      // eccentric (going down) vs concentric (driving up)
      const concentric = phase > 0.5
      const drive = concentric ? Math.sin((phase - 0.5) * Math.PI * 2) * 0.5 + 0.5 : depth * 0.6

      line(limbs.shank, r.ankle, r.knee)
      line(limbs.thigh, r.knee, r.hip)
      line(limbs.torso, r.hip, r.shoulder)
      line(limbs.upper, r.shoulder, r.elbow)
      line(limbs.fore, r.elbow, r.hand)
      limbs.head.setAttribute('cx', r.head.x.toFixed(1))
      limbs.head.setAttribute('cy', r.head.y.toFixed(1))
      limbs.bar.setAttribute('cx', r.bar.x.toFixed(1))
      limbs.bar.setAttribute('cy', r.bar.y.toFixed(1))
      limbs.plate.setAttribute('cx', r.bar.x.toFixed(1))
      limbs.plate.setAttribute('cy', r.bar.y.toFixed(1))
      // muscle overlays sit on the limbs, offset to the working side
      const off = (a: { x: number; y: number }, b: { x: number; y: number }, k: number) => {
        const dx = b.x - a.x
        const dy = b.y - a.y
        const len = Math.hypot(dx, dy) || 1
        return { x: (-dy / len) * k, y: (dx / len) * k }
      }
      const o1 = off(r.knee, r.hip, 10)
      line(limbs.mQuad, { x: r.knee.x + o1.x, y: r.knee.y + o1.y }, { x: r.hip.x + o1.x * 0.6 + (r.knee.x - r.hip.x) * 0.15, y: r.hip.y + o1.y * 0.6 + (r.knee.y - r.hip.y) * 0.15 })
      const o2 = off(r.hip, r.shoulder, -9)
      line(limbs.mErec, { x: r.hip.x + o2.x + (r.shoulder.x - r.hip.x) * 0.08, y: r.hip.y + o2.y + (r.shoulder.y - r.hip.y) * 0.08 }, { x: r.hip.x + o2.x + (r.shoulder.x - r.hip.x) * 0.7, y: r.hip.y + o2.y + (r.shoulder.y - r.hip.y) * 0.7 })
      limbs.mGlute.setAttribute('cx', (r.hip.x - 12).toFixed(1))
      limbs.mGlute.setAttribute('cy', (r.hip.y + 4).toFixed(1))
      const o3 = off(r.ankle, r.knee, -8)
      line(limbs.mCalf, { x: r.ankle.x + o3.x, y: r.ankle.y - 18 + o3.y }, { x: r.knee.x + o3.x, y: r.knee.y + 22 + o3.y })
      for (const [k, el] of [['knee', limbs.jKnee], ['hip', limbs.jHip], ['spine', limbs.jSpine]] as const) {
        const pt = k === 'knee' ? r.knee : k === 'hip' ? r.hip : { x: (r.hip.x + r.shoulder.x) / 2, y: (r.hip.y + r.shoulder.y) / 2 }
        el.setAttribute('cx', pt.x.toFixed(1))
        el.setAttribute('cy', pt.y.toFixed(1))
        el.style.opacity = String(smooth(0.3, 0.45, p))
      }
      limbs.angle.textContent = `${Math.round(r.lean / (Math.PI / 180))}°`
      limbs.angle.setAttribute('x', (r.shoulder.x + 22).toFixed(1))
      limbs.angle.setAttribute('y', ((r.hip.y + r.shoulder.y) / 2).toFixed(1))
      limbs.angle.style.opacity = String(smooth(0.3, 0.45, p))

      const act = {
        quad: active * (0.25 + 0.75 * drive),
        glute: active * (0.2 + 0.8 * drive * depth * 1.2),
        erec: active * (0.35 + 0.45 * depth),
        calf: active * 0.3,
      }
      limbs.mQuad.style.stroke = heat(act.quad)
      limbs.mGlute.style.fill = heat(act.glute)
      limbs.mErec.style.stroke = heat(act.erec)
      limbs.mCalf.style.stroke = heat(act.calf)
      for (const m of [limbs.mQuad, limbs.mGlute, limbs.mErec, limbs.mCalf]) m.style.opacity = String(0.25 + active * 0.75)

      // counters
      const reps = Math.min(REPS, Math.floor(repT + 0.001))
      if (repsEl.current) repsEl.current.textContent = active > 0.05 ? String(reps) : '0'
      if (formEl.current) formEl.current.textContent = active > 0.05 ? String(Math.round(lerp(71, 94, smooth(0.62, 1, p)))) : '--'
      if (peakEl.current) peakEl.current.textContent = active > 0.05 ? String(Math.round(act.quad * 100)) : '--'

      // traces: time scrolls them, scroll sets their amplitude
      const dt = Math.min(0.05, time - lastT)
      lastT = time
      const steps = Math.max(1, Math.round(dt * 120))
      for (let st = 0; st < steps; st++) {
        head = (head + 1) % 240
        const tt = time + st / 120
        TRACES.forEach((tr, i) => {
          const a = act[tr.key] + 0.03
          history[i][head] = semgSample(tt * 3, a, 55, tr.seed) * (reduced ? 0.6 : 1)
        })
      }
      const w = c.width
      const h = c.height
      g.clearRect(0, 0, w, h)
      const lane = h / TRACES.length
      TRACES.forEach((_, i) => {
        const mid = lane * i + lane / 2
        g.strokeStyle = 'rgba(232,238,244,0.08)'
        g.lineWidth = 1
        g.beginPath()
        g.moveTo(0, mid)
        g.lineTo(w, mid)
        g.stroke()
        g.strokeStyle = i === 0 ? '#3fd0e6' : i === 1 ? '#7fe3f1' : '#f2a65a'
        g.lineWidth = 1.25 * dpr
        g.beginPath()
        for (let k = 0; k < 240; k++) {
          const v = history[i][(head + 1 + k) % 240]
          const x = (k / 239) * w
          const y = mid + v * lane * 0.42
          if (k === 0) g.moveTo(x, y)
          else g.lineTo(x, y)
        }
        g.stroke()
      })
    }
    const tick = () => frame(performance.now() / 1000)
    gsap.ticker.add(tick)
    if (reduced) tick()
    return () => {
      gsap.ticker.remove(tick)
      window.removeEventListener('resize', resize)
      io.disconnect()
    }
  }, [reduced])

  return (
    <section ref={section} id="problem" aria-labelledby="problem-h" data-moment="pinned-chapters" className="overflow-hidden bg-bg">
      <div className="wrap grid gap-x-6 gap-y-8 lg:grid-cols-12">
        <div className="flex flex-col lg:col-span-5">
          <h2 id="problem-h" className="h2">
            Lifting data, from guesswork to every rep
          </h2>
          <div className="relative mt-12 min-h-[200px] max-lg:mt-8 max-lg:min-h-[180px]">
            {reduced ? (
              <ol className="m-0 list-none space-y-6 p-0">
                {beats.map((b) => (
                  <li key={b.id}>
                    <p className="t-label m-0">{b.label}</p>
                    <p className="h3 mt-2 mb-0">{b.title}</p>
                    <p className="mt-2 mb-0 text-text">{b.body}</p>
                  </li>
                ))}
              </ol>
            ) : (
              beats.map((b, i) => (
                <article
                  key={b.id}
                  aria-hidden={i !== beat}
                  className="absolute inset-0 transition-[opacity,translate] duration-500 ease-[var(--ease-enter)]"
                  style={{ opacity: i === beat ? 1 : 0, translate: `0 ${i === beat ? 0 : i < beat ? -16 : 16}px` }}
                >
                  <p className="t-label m-0">{b.label}</p>
                  <p className="h3 mt-3 mb-0">{b.title}</p>
                  <p className="measure mt-3 mb-0 text-[18px] leading-[1.6] text-text">{b.body}</p>
                </article>
              ))
            )}
          </div>
          {!reduced && (
            <div className="mt-auto max-lg:hidden" aria-hidden="true">
              <div className="flex justify-between">
                {beats.map((b, i) => (
                  <span key={b.id} className="t-label" style={{ color: i <= beat ? 'var(--color-ink)' : undefined }}>
                    {b.label.split(' · ')[0]}
                  </span>
                ))}
              </div>
              <div className="mt-3 h-px bg-line">
                <div ref={barEl} className="h-px origin-left scale-x-0 bg-accent" />
              </div>
            </div>
          )}
        </div>

        <div className="relative lg:col-span-7" aria-hidden="true">
          <div className="grid grid-cols-7 gap-6 rounded-[var(--radius-lg)] border border-line bg-surface p-6 max-sm:grid-cols-1 max-sm:p-4">
            <svg ref={svg} viewBox="40 60 340 420" className="col-span-4 h-[min(52svh,440px)] w-full max-sm:h-[30svh]">
              <defs>
                <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse">
                  <path d="M20 0H0V20" fill="none" stroke="rgba(232,238,244,0.05)" />
                </pattern>
              </defs>
              <rect x="40" y="60" width="340" height="420" fill="url(#grid)" />
              <line x1="90" y1="462" x2="330" y2="462" stroke="rgba(232,238,244,0.25)" />
              <line x1="196" y1="460" x2="238" y2="460" stroke="#2a3a4c" strokeWidth="10" strokeLinecap="round" />
              <g stroke="#1e2b3a" strokeLinecap="round">
                <line data-l="shank" strokeWidth="26" />
                <line data-l="thigh" strokeWidth="34" />
                <line data-l="torso" strokeWidth="40" />
                <line data-l="upper" strokeWidth="16" />
                <line data-l="fore" strokeWidth="13" />
              </g>
              <circle data-l="head" r="19" fill="#1e2b3a" />
              <g strokeLinecap="round" style={{ mixBlendMode: 'screen' }}>
                <line data-m="calf" strokeWidth="10" />
                <line data-m="quad" strokeWidth="14" />
                <line data-m="erec" strokeWidth="10" />
                <circle data-m="glute" r="15" />
              </g>
              <circle data-l="plate" r="40" fill="none" stroke="rgba(232,238,244,0.35)" strokeWidth="6" />
              <circle data-l="bar" r="6" fill="#e8eef4" />
              <g fill="none" stroke="#f2a65a" strokeWidth="1.5">
                <circle data-j="knee" r="7" />
                <circle data-j="hip" r="7" />
                <circle data-j="spine" r="7" />
              </g>
              <text data-l="angle" fill="#f2a65a" fontFamily="JetBrains Mono, monospace" fontSize="13" />
            </svg>
            <div className="col-span-3 flex flex-col justify-between gap-4 max-sm:hidden">
              <dl className="m-0 grid gap-4">
                <div>
                  <dt className="t-label">Reps</dt>
                  <dd className="m-0 font-mono text-[length:var(--t-stat)] leading-tight tabular">
                    <span ref={repsEl}>0</span>
                    <span className="text-muted text-[16px]"> of {REPS}</span>
                  </dd>
                </div>
                <div>
                  <dt className="t-label">Form score</dt>
                  <dd className="m-0 font-mono text-[length:var(--t-stat)] leading-tight tabular">
                    <span ref={formEl}>--</span>
                    <span className="text-muted text-[16px]"> %</span>
                  </dd>
                </div>
                <div>
                  <dt className="t-label">Quadriceps</dt>
                  <dd className="m-0 font-mono text-[length:var(--t-stat)] leading-tight tabular">
                    <span ref={peakEl}>--</span>
                    <span className="text-muted text-[16px]"> % MVC</span>
                  </dd>
                </div>
              </dl>
            </div>
            <div className="col-span-7 max-sm:col-span-1">
              <div className="mb-2 flex gap-5 font-mono text-[13px] text-muted">
                {TRACES.map((t, i) => (
                  <span key={t.key} className="inline-flex items-center gap-2">
                    <i className="inline-block h-0.5 w-4" style={{ background: i === 0 ? '#3fd0e6' : i === 1 ? '#7fe3f1' : '#f2a65a' }} />
                    {t.name}
                  </span>
                ))}
              </div>
              <canvas ref={canvas} className="block h-[min(16svh,130px)] w-full" />
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
