import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { hero, PRIMARY_ACTION } from '../data/content'
import { gsap, prefersReducedMotion, useIntroDone, useReducedMotion } from '../lib/motion'
import { setCursor } from '../lib/cursor'
import { Arrow, MagneticLink, SplitChars } from './ui'
import type { Node } from './TorsoScene'

const Stage = lazy(() => import('./HeroStage'))

const NODE_NAMES: Record<string, string> = {
  'pec-L': 'Left pectoralis · sEMG 1',
  'pec-R': 'Right pectoralis · sEMG 2',
  'delt-L': 'Left deltoid · sEMG 3',
  'delt-R': 'Right deltoid · sEMG 4',
  'lat-L': 'Left latissimus · sEMG 5',
  'lat-R': 'Right latissimus · sEMG 6',
  'erec-L': 'Left erector · sEMG 7',
  'erec-R': 'Right erector · sEMG 8',
  'imu-T2': 'IMU at T2 · upper spine',
  'imu-T12': 'IMU at T12 · mid spine',
  'imu-L4': 'IMU at L4 · lower spine',
}

export default function Hero3D() {
  const introDone = useIntroDone()
  const reduced = useReducedMotion()
  const root = useRef<HTMLElement>(null)
  const played = useRef(false)
  const [ready, setReady] = useState(false)

  // Entrance: characters rise out of their word masks once the preloader hands over.
  useEffect(() => {
    const el = root.current
    if (!el) return
    if (prefersReducedMotion()) {
      el.classList.add('is-entered')
      return
    }
    if (!introDone || played.current) return
    played.current = true
    const chars = el.querySelectorAll('[data-char]')
    const after = el.querySelectorAll('[data-enter-after]')
    const tl = gsap.timeline({ onComplete: () => el.classList.add('is-entered') })
    tl.fromTo(chars, { y: 0, yPercent: 110, rotate: 6 }, { y: 0, yPercent: 0, rotate: 0, duration: 0.9, ease: 'expo.out', stagger: 0.022 })
      .fromTo(after, { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: 0.6, ease: 'power3.out', stagger: 0.07 }, '-=0.6')
      .fromTo('[data-stage]', { opacity: 0, scale: 0.98 }, { opacity: 1, scale: 1, duration: 1.1, ease: 'power3.out' }, 0.1)
    setReady(true)
    return () => {
      tl.kill()
    }
  }, [introDone])

  useEffect(() => {
    if (reduced) setReady(true)
  }, [reduced])

  const onNode = (n: Node | null) => setCursor({ mode: 'inspect', label: n ? NODE_NAMES[n.id] : 'Inspect sensors' })

  return (
    <section ref={root} id="top" className="hero" aria-labelledby="hero-h" data-enter style={{ ['--h' as string]: 1, padding: 0 }}>
      <div className="wrap flex h-svh min-h-[640px] flex-col pt-[calc(var(--nav)+48px)] pb-6 max-sm:pt-[calc(var(--nav)+40px)]">
        <div className="grid grid-cols-12 gap-x-6 gap-y-6">
          <h1 id="hero-h" className="h1 col-span-12 m-0 lg:col-span-7 xl:col-span-7" aria-label={hero.h1}>
            <SplitChars text={hero.h1} />
          </h1>
          <div className="col-span-12 flex flex-col gap-5 lg:col-span-5 lg:col-start-8 lg:self-end xl:col-span-4 xl:col-start-9">
            <p data-enter-after className="lead m-0">
              {hero.lead}
            </p>
            <div data-enter-after className="flex flex-wrap gap-3 max-sm:flex-col">
              <MagneticLink href="#waitlist" className="btn btn--primary">
                {PRIMARY_ACTION} <Arrow />
              </MagneticLink>
              <MagneticLink href="#hardware" className="btn" strength={0.25}>
                {hero.secondary}
              </MagneticLink>
            </div>
          </div>
        </div>

        <div
          data-stage
          className="relative mt-6 min-h-[280px] flex-1"
          onPointerEnter={() => setCursor({ mode: 'inspect', label: 'Inspect sensors' })}
          onPointerLeave={() => setCursor({ mode: 'default', label: null })}
          role="img"
          aria-label="A compression shirt drawn as a wireframe, with eight round sEMG electrodes over the chest, shoulders, lats and lower back, and three square IMU modules down the spine."
        >
          <Suspense fallback={<StageFallback />}>{ready ? <Stage onNode={onNode} /> : <StageFallback />}</Suspense>
          <p data-enter-after className="t-label pointer-events-none absolute bottom-0 left-0 m-0 flex items-center gap-4">
            <span className="inline-flex items-center gap-2">
              <i className="inline-block size-2 rounded-full bg-accent" /> sEMG electrode
            </span>
            <span className="inline-flex items-center gap-2">
              <i className="inline-block size-2 bg-warn" /> IMU
            </span>
          </p>
          <p data-enter-after className="t-label pointer-events-none absolute right-0 bottom-0 m-0 max-sm:hidden">
            {hero.fact}
          </p>
        </div>
      </div>
    </section>
  )
}

function StageFallback() {
  return (
    <svg viewBox="0 0 400 300" className="absolute inset-0 m-auto h-full w-full opacity-60" aria-hidden="true">
      <path
        d="M150 40 Q200 30 250 40 L300 70 L330 150 L300 160 L285 110 L280 270 L120 270 L115 110 L100 160 L70 150 L100 70 Z"
        fill="none"
        stroke="#3fd0e6"
        strokeOpacity=".5"
      />
    </svg>
  )
}
