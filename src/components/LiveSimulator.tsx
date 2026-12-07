import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { exercises, muscles, type Exercise } from '../data/content'
import { gsap, semgSample, useReducedMotion } from '../lib/motion'
import { setCursor } from '../lib/cursor'

const TAU = Math.PI * 2

/** Model of one muscle's activation (% MVC) through a rep. phase 0 to 0.5 lowers, 0.5 to 1 drives. */
function activation(ex: Exercise, key: string, phase: number, fatigue: boolean) {
  const depth = 0.5 - 0.5 * Math.cos(phase * TAU)
  const concentric = phase >= 0.5
  const curve = concentric ? 0.62 + 0.38 * Math.sin((phase - 0.5) * Math.PI) : 0.4 + 0.42 * depth
  const f = fatigue ? 1.12 : 1
  return Math.min(100, ex.peak[key] * curve * f)
}

export default function LiveSimulator() {
  const reduced = useReducedMotion()
  const [exId, setExId] = useState<Exercise['id']>('squat')
  const [phase, setPhase] = useState(0.62)
  const [playing, setPlaying] = useState(!reduced)
  const [fatigue, setFatigue] = useState(false)
  const ex = exercises.find((e) => e.id === exId)!
  const canvas = useRef<HTMLCanvasElement>(null)
  const live = useRef({ phase, ex, fatigue })
  live.current = { phase, ex, fatigue }

  // Autoplay: one rep every 3.2 s, paused by the button, by dragging, and under reduced motion.
  useEffect(() => {
    if (!playing || reduced) return
    let last = performance.now()
    const tick = () => {
      const now = performance.now()
      const dt = (now - last) / 1000
      last = now
      setPhase((p) => (p + dt / 3.2) % 1)
    }
    gsap.ticker.add(tick)
    return () => gsap.ticker.remove(tick)
  }, [playing, reduced])

  useEffect(() => {
    if (reduced) setPlaying(false)
  }, [reduced])

  const rows = useMemo(
    () =>
      muscles
        .map((m) => ({ ...m, v: activation(ex, m.key, phase, fatigue) }))
        .sort((a, b) => ex.peak[b.key] - ex.peak[a.key]),
    [ex, phase, fatigue],
  )
  const top3 = rows.slice(0, 3)
  const imbalance = fatigue ? 0.14 : 0.03
  const medianHz = Math.round(ex.baseHz * (fatigue ? 0.82 : 1))
  const alerts = ex.alerts.filter((a) => phase >= a.at[0] && phase <= a.at[1] && (a.when === 'always' || fatigue))
  const phaseName = phase < 0.5 ? 'Eccentric' : 'Concentric'

  // sEMG trace for the lead muscle: amplitude follows activation, frequency the median frequency.
  useEffect(() => {
    const c = canvas.current!
    const g = c.getContext('2d')!
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const N = 320
    const buf = new Float32Array(N)
    let head = 0
    let lastT = performance.now() / 1000
    let visible = true
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting))
    io.observe(c)
    const resize = () => {
      c.width = c.clientWidth * dpr
      c.height = c.clientHeight * dpr
    }
    resize()
    window.addEventListener('resize', resize)
    const draw = () => {
      if (!visible) return
      const now = performance.now() / 1000
      const { phase: ph, ex: e, fatigue: fa } = live.current
      const lead = Object.entries(e.peak).sort((a, b) => b[1] - a[1])[0][0]
      const a = activation(e, lead, ph, fa) / 100
      const hz = e.baseHz * (fa ? 0.82 : 1)
      const steps = reduced ? N : Math.max(1, Math.round((now - lastT) * 160))
      lastT = now
      for (let i = 0; i < steps; i++) {
        head = (head + 1) % N
        buf[head] = semgSample(now * 2 + i / 160, a, hz * 0.6, 0.8)
      }
      const w = c.width
      const h = c.height
      g.clearRect(0, 0, w, h)
      g.strokeStyle = 'rgba(232,238,244,0.08)'
      g.lineWidth = 1
      for (let k = 1; k < 4; k++) {
        g.beginPath()
        g.moveTo(0, (h * k) / 4)
        g.lineTo(w, (h * k) / 4)
        g.stroke()
      }
      g.strokeStyle = fa ? '#f2a65a' : '#3fd0e6'
      g.lineWidth = 1.4 * dpr
      g.beginPath()
      for (let k = 0; k < N; k++) {
        const v = buf[(head + 1 + k) % N]
        const x = (k / (N - 1)) * w
        const y = h / 2 + v * h * 0.4
        if (k === 0) g.moveTo(x, y)
        else g.lineTo(x, y)
      }
      g.stroke()
    }
    gsap.ticker.add(draw)
    draw()
    return () => {
      gsap.ticker.remove(draw)
      io.disconnect()
      window.removeEventListener('resize', resize)
    }
  }, [reduced])

  return (
    <section id="simulator" aria-labelledby="sim-h" className="bg-surface" style={{ ['--h' as string]: 1 }}>
      <div className="wrap">
        <div className="grid gap-6 lg:grid-cols-12">
          <h2 id="sim-h" className="h2 lg:col-span-7">
            Telemetry simulator for three lifts
          </h2>
          <p className="lead m-0 lg:col-span-4 lg:col-start-9 lg:self-end">
            Pick a lift and drag through the rep. The figures come from a model of the prototype, built to show what a coach would read.
          </p>
        </div>

        <div className="mt-12 grid gap-6 max-lg:mt-8 lg:grid-cols-12">
          {/* Controls */}
          <div className="card flex flex-col gap-6 lg:col-span-4">
            <fieldset className="m-0 border-0 p-0">
              <legend className="t-label mb-3">Lift</legend>
              <div className="grid grid-cols-3 gap-1 rounded-full border border-line p-1">
                {exercises.map((e) => (
                  <button
                    key={e.id}
                    type="button"
                    aria-pressed={e.id === exId}
                    onClick={() => setExId(e.id)}
                    className="relative min-h-11 rounded-full px-2 text-[15px] font-medium text-text"
                  >
                    {e.id === exId && (
                      <motion.span layoutId="lift-pill" className="absolute inset-0 rounded-full bg-ink" transition={{ type: 'spring', stiffness: 420, damping: 36 }} />
                    )}
                    <span className={`relative ${e.id === exId ? 'text-bg' : ''}`}>{e.name}</span>
                  </button>
                ))}
              </div>
            </fieldset>

            <div>
              <div className="flex items-baseline justify-between">
                <label htmlFor="phase" className="t-label">
                  Rep phase
                </label>
                <span className="font-mono text-[13px] text-ink tabular">
                  {phaseName} · {Math.round(phase * 100)}%
                </span>
              </div>
              <input
                id="phase"
                type="range"
                min={0}
                max={1000}
                value={Math.round(phase * 1000)}
                onChange={(e) => {
                  setPlaying(false)
                  setPhase(Number(e.target.value) / 1000)
                }}
                onPointerEnter={() => setCursor({ mode: 'drag', label: 'Drag' })}
                onPointerLeave={() => setCursor({ mode: 'default', label: null })}
                className="sim-range mt-3 w-full"
                aria-valuetext={`${phaseName}, ${Math.round(phase * 100)} percent through the rep`}
              />
              <div className="mt-1 flex justify-between t-label">
                <span>Lowering</span>
                <span>Bottom</span>
                <span>Driving up</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button type="button" className="btn" onClick={() => setPlaying((p) => !p)} aria-pressed={playing} disabled={reduced}>
                {playing ? 'Pause the rep' : 'Play the rep'}
              </button>
              <button
                type="button"
                role="switch"
                aria-checked={fatigue}
                onClick={() => setFatigue((f) => !f)}
                className="inline-flex min-h-11 items-center gap-3 text-[15px] text-text"
              >
                <span className={`relative inline-block h-6 w-10 rounded-full border transition-colors ${fatigue ? 'border-warn bg-warn/25' : 'border-line bg-bg'}`}>
                  <motion.span
                    className={`absolute top-[3px] left-[3px] size-4 rounded-full ${fatigue ? 'bg-warn' : 'bg-muted'}`}
                    animate={{ x: fatigue ? 16 : 0 }}
                    transition={{ type: 'spring', stiffness: 500, damping: 32 }}
                  />
                </span>
                Add fatigue, set 4 of 4
              </button>
            </div>
          </div>

          {/* Activation */}
          <div className="card lg:col-span-4">
            <h3 className="t-card">Muscle activation</h3>
            <p className="t-label mt-1 mb-4">% of max voluntary contraction</p>
            <ul className="m-0 list-none space-y-2.5 p-0">
              {rows.map((m) => (
                <li key={m.key} className="grid grid-cols-[132px_1fr_40px] items-center gap-3 text-[15px]">
                  <span className="truncate text-text">{m.name}</span>
                  <span className="relative h-1.5 overflow-hidden rounded-full bg-bg">
                    <motion.span
                      className="absolute inset-0 origin-left rounded-full"
                      style={{ background: m.v > 70 ? '#f2a65a' : '#3fd0e6' }}
                      animate={{ scaleX: m.v / 100 }}
                      transition={{ duration: 0.12, ease: 'linear' }}
                    />
                  </span>
                  <span className="text-right font-mono text-[13px] tabular">{Math.round(m.v)}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Signal, symmetry, alerts */}
          <div className="card flex flex-col gap-5 lg:col-span-4">
            <div>
              <div className="flex items-baseline justify-between">
                <h3 className="t-card">{top3[0].name} signal</h3>
                <span className="font-mono text-[13px] tabular" style={{ color: fatigue ? '#f2a65a' : undefined }}>
                  {medianHz} Hz median
                </span>
              </div>
              <canvas ref={canvas} className="mt-3 block h-20 w-full" aria-hidden="true" />
            </div>
            <div>
              <p className="t-label m-0 mb-2">Left and right symmetry</p>
              <ul className="m-0 list-none space-y-2 p-0">
                {top3.map((m) => {
                  const L = m.v * (1 - imbalance / 2)
                  const R = m.v * (1 + imbalance / 2)
                  return (
                    <li key={m.key} className="grid grid-cols-[1fr_1fr] items-center gap-1 font-mono text-[13px]">
                      <span className="relative h-1.5 rounded-full bg-bg">
                        <motion.span className="absolute inset-0 origin-right rounded-full bg-accent" animate={{ scaleX: L / 100 }} transition={{ duration: 0.12, ease: 'linear' }} />
                      </span>
                      <span className="relative h-1.5 rounded-full bg-bg">
                        <motion.span
                          className="absolute inset-0 origin-left rounded-full"
                          style={{ background: fatigue ? '#f2a65a' : '#3fd0e6' }}
                          animate={{ scaleX: R / 100 }}
                          transition={{ duration: 0.12, ease: 'linear' }}
                        />
                      </span>
                    </li>
                  )
                })}
              </ul>
              <p className="t-label mt-2 mb-0 flex justify-between">
                <span>Left</span>
                <span className="tabular">{Math.round(imbalance * 100)}% apart</span>
                <span>Right</span>
              </p>
            </div>
            <div className="min-h-[84px]" aria-live="polite">
              <AnimatePresence mode="wait" initial={false}>
                {alerts.length ? (
                  alerts.map((a) => (
                    <motion.p
                      key={a.text}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.2 }}
                      className="m-0 mb-2 rounded-[var(--radius-md)] border border-warn/50 bg-warn/10 px-3 py-2 text-[15px] leading-snug text-ink"
                    >
                      {a.text}
                    </motion.p>
                  ))
                ) : (
                  <motion.p key="ok" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="m-0 text-[15px] text-text">
                    Form within range for this part of the rep.
                  </motion.p>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
