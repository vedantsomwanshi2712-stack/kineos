import { useEffect, useRef, useState } from 'react'
import { gsap, getLenis, markIntroDone, prefersReducedMotion, semgSample } from '../lib/motion'

const LOG = [
  ['Seam bus continuity', '6 of 6 lines'],
  ['sEMG electrodes', '8 of 8 in contact'],
  ['Skin impedance', '38 kΩ, in range'],
  ['IMU T2, T12, L4', 'zeroed to gravity'],
  ['Model', 'loaded, 210 KB int8'],
  ['Haptics', '2 motors ready'],
] as const

/**
 * Sensor calibration sequence. Counts 0 to 100 while the sEMG trace settles from noise into
 * clean bursts, prints the start-up log, then splits like a curtain into the hero.
 */
export default function Preloader() {
  const [gone, setGone] = useState(() => prefersReducedMotion())
  const root = useRef<HTMLDivElement>(null)
  const pct = useRef<HTMLSpanElement>(null)
  const bar = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [lines, setLines] = useState(0)
  const tl = useRef<gsap.core.Timeline | null>(null)

  useEffect(() => {
    if (gone) {
      markIntroDone()
      return
    }
    document.documentElement.classList.add('is-loading')
    getLenis()?.stop()

    const c = canvas.current!
    const ctx = c.getContext('2d')!
    const state = { p: 0 }
    let raf = 0
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const resize = () => {
      c.width = c.clientWidth * dpr
      c.height = c.clientHeight * dpr
    }
    resize()
    window.addEventListener('resize', resize)

    const t0 = performance.now()
    const draw = () => {
      const t = (performance.now() - t0) / 1000
      const w = c.width
      const h = c.height
      ctx.clearRect(0, 0, w, h)
      // baseline grid
      ctx.strokeStyle = 'rgba(232,238,244,0.07)'
      ctx.lineWidth = 1
      for (let i = 1; i < 4; i++) {
        ctx.beginPath()
        ctx.moveTo(0, (h * i) / 4)
        ctx.lineTo(w, (h * i) / 4)
        ctx.stroke()
      }
      // trace: noisy at 0%, clean muscle bursts at 100%
      const clean = state.p
      ctx.strokeStyle = '#3fd0e6'
      ctx.lineWidth = 1.5 * dpr
      ctx.beginPath()
      const n = Math.floor(w / (2 * dpr))
      for (let i = 0; i <= n; i++) {
        const x = (i / n) * w
        const tt = t * 1.6 + i / n * 4
        const burst = Math.max(0, Math.sin(tt * 2.2)) ** 3
        const env = (1 - clean) * 0.55 + clean * (0.06 + burst * 0.94)
        const y = h / 2 + semgSample(tt, env * h * 0.36, 38, 1.7)
        if (i === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.stroke()
      raf = requestAnimationFrame(draw)
    }
    raf = requestAnimationFrame(draw)

    const finish = () => {
      document.documentElement.classList.remove('is-loading')
      getLenis()?.start()
      cancelAnimationFrame(raf)
      setGone(true)
    }

    const timeline = gsap.timeline({ delay: 0.15 })
    tl.current = timeline
    timeline
      .to(state, {
        p: 1,
        duration: 2.0,
        ease: 'power2.inOut',
        onUpdate: () => {
          const v = Math.round(state.p * 100)
          if (pct.current) pct.current.textContent = String(v).padStart(3, '0')
          if (bar.current) bar.current.style.transform = `scaleX(${state.p})`
          setLines(Math.min(LOG.length, Math.floor(state.p * (LOG.length + 0.6))))
        },
      })
      .to('[data-pl-inner]', { opacity: 0, y: -12, duration: 0.3, ease: 'power2.in' }, '+=0.1')
      .add(() => markIntroDone())
      .to('[data-pl-top]', { yPercent: -100, duration: 0.8, ease: 'expo.inOut' }, '<')
      .to('[data-pl-bot]', { yPercent: 100, duration: 0.8, ease: 'expo.inOut' }, '<')
      .add(finish)

    return () => {
      timeline.kill()
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      document.documentElement.classList.remove('is-loading')
    }
  }, [gone])

  if (gone) return null

  const skip = () => tl.current?.progress(1)

  return (
    <div ref={root} className="fixed inset-0 z-[100]" role="status" aria-live="polite" aria-label="Calibrating sensors">
      <div data-pl-top className="absolute inset-x-0 top-0 h-1/2 bg-bg" />
      <div data-pl-bot className="absolute inset-x-0 bottom-0 h-1/2 bg-bg" />
      <div data-pl-inner className="absolute inset-0 flex items-center">
        <div className="wrap">
          <div className="flex items-baseline justify-between gap-6">
            <p className="t-label">Kineos · sensor calibration</p>
            <button type="button" onClick={skip} className="t-label link min-h-11 px-2">
              Skip calibration
            </button>
          </div>
          <div className="mt-6 grid gap-8 md:grid-cols-12 md:items-end">
            <div className="md:col-span-7">
              <canvas ref={canvas} className="block h-40 w-full md:h-56" aria-hidden="true" />
              <div className="mt-4 h-px w-full bg-line">
                <div ref={bar} className="h-px w-full origin-left scale-x-0 bg-accent" />
              </div>
            </div>
            <div className="md:col-span-4 md:col-start-9">
              <p className="m-0 font-mono text-[96px] leading-none tracking-tight tabular md:text-[128px]">
                <span ref={pct}>000</span>
                <span className="text-muted text-[40px] align-top">%</span>
              </p>
              <ul className="mt-6 space-y-1 p-0 font-mono text-[13px] leading-6 list-none">
                {LOG.map(([k, v], i) => (
                  <li key={k} className="flex justify-between gap-4" style={{ opacity: i < lines ? 1 : 0.18 }}>
                    <span className="text-text">{k}</span>
                    <span className={i < lines ? 'text-accent' : 'text-muted'}>{i < lines ? v : 'waiting'}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
