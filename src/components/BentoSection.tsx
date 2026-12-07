import { useEffect, useRef, type ReactNode } from 'react'
import { buyers, founder, market, signals, status } from '../data/content'
import { gsap, isFinePointer, onVelocity, prefersReducedMotion } from '../lib/motion'
import RollingNumber from './RollingNumber'

/** Card that tilts toward the pointer and lights its border where the pointer is. */
function TiltCard({ children, className = '' }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current!
    if (!isFinePointer() || prefersReducedMotion()) return
    gsap.set(el, { transformPerspective: 900 })
    const rx = gsap.quickTo(el, 'rotationX', { duration: 0.6, ease: 'power3.out' })
    const ry = gsap.quickTo(el, 'rotationY', { duration: 0.6, ease: 'power3.out' })
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect()
      const x = (e.clientX - r.left) / r.width
      const y = (e.clientY - r.top) / r.height
      el.style.setProperty('--mx', `${x * 100}%`)
      el.style.setProperty('--my', `${y * 100}%`)
      el.style.setProperty('--spot', '1')
      ry((x - 0.5) * 8)
      rx((0.5 - y) * 8)
    }
    const leave = () => {
      el.style.setProperty('--spot', '0')
      rx(0)
      ry(0)
    }
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerleave', leave)
    return () => {
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerleave', leave)
    }
  }, [])
  return (
    <div ref={ref} className={`card spot will-change-transform ${className}`}>
      {children}
    </div>
  )
}

/** Skews its children by scroll speed, settling to zero at rest. */
function useVelocitySkew<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  useEffect(() => {
    const el = ref.current
    if (!el || prefersReducedMotion()) return
    const set = gsap.quickSetter(el, 'skewY', 'deg')
    let cur = 0
    return onVelocity((v) => {
      const target = Math.max(-3, Math.min(3, v * 0.12))
      cur += (target - cur) * 0.15
      set(Math.abs(cur) < 0.01 ? 0 : cur)
    })
  }, [])
  return ref
}

export default function BentoSection() {
  const grid = useVelocitySkew<HTMLDivElement>()
  return (
    <>
      <section id="buyers" aria-labelledby="buyers-h" style={{ ['--h' as string]: 2 }}>
        <div className="wrap">
          <div className="grid gap-6 lg:grid-cols-12">
            <h2 id="buyers-h" className="h2 lg:col-span-7">
              Buyers who pay for the data
            </h2>
            <p className="lead m-0 lg:col-span-4 lg:col-start-9 lg:self-end">
              Kineos sells to clinics and coaches who bill for outcomes. Consumers buying a shirt for vanity are the market it avoids.
            </p>
          </div>

          <div ref={grid} className="mt-12 grid grid-cols-1 gap-6 max-lg:mt-8 md:grid-cols-2 lg:grid-cols-12" style={{ transformOrigin: '50% 0' }}>
            {buyers.beachhead.map((b) => (
              <TiltCard key={b.title} className="lg:col-span-4">
                <p className="t-label m-0">Beachhead</p>
                <h3 className="t-card mt-3">{b.title}</h3>
                <p className="mt-2 mb-0 text-text">{b.body}</p>
              </TiltCard>
            ))}

            <figure className="relative m-0 overflow-hidden rounded-[var(--radius-lg)] border border-line md:col-span-2 lg:col-span-4 lg:row-span-2">
              <img
                src={`${import.meta.env.BASE_URL}pod-seam.webp`}
                alt="The Kineos pod, a matte black capsule with one status light, resting on the shirt where two woven silver seams cross."
                width={1000}
                height={1209}
                loading="lazy"
                decoding="async"
                data-source="client"
                data-subject="product"
                className="h-full w-full object-cover max-lg:aspect-[4/3] max-lg:object-[50%_35%]"
              />
            </figure>

            <TiltCard className="lg:col-span-5">
              <h3 className="t-card">What lifters, coaches and physios use today</h3>
              <dl className="mt-4 mb-0 grid gap-3">
                {buyers.workarounds.map(([who, what]) => (
                  <div key={who} className="grid grid-cols-[150px_1fr] gap-4 border-t border-line pt-3 max-sm:grid-cols-1 max-sm:gap-1">
                    <dt className="text-ink">{who}</dt>
                    <dd className="m-0 text-text">{what}</dd>
                  </div>
                ))}
              </dl>
            </TiltCard>
            <TiltCard className="lg:col-span-3">
              <p className="t-label m-0">Expansion</p>
              <h3 className="t-card mt-3">{buyers.horizon.title}</h3>
              <p className="mt-2 mb-0 text-text">{buyers.horizon.body}</p>
            </TiltCard>

            {buyers.cases.map((c) => (
              <TiltCard key={c.name} className="lg:col-span-4">
                <div className="flex items-baseline justify-between gap-4">
                  <h3 className="t-card">{c.name}</h3>
                  <span className={`t-label ${c.good ? 'text-accent' : 'text-warn'}`}>{c.verdict}</span>
                </div>
                <p className="mt-5 mb-0 font-display text-[length:var(--t-stat)] leading-none font-medium tracking-tight">
                  <RollingNumber value={c.price} prefix={c.prefix} suffix={c.suffix} />
                </p>
                <p className="t-label mt-2 mb-0">{c.unit}</p>
                <p className="mt-4 mb-0 text-text">{c.body}</p>
              </TiltCard>
            ))}
          </div>
        </div>
      </section>

      <section id="market" aria-labelledby="market-h" className="bg-brand text-brand-ink" style={{ ['--h' as string]: 1 }}>
        <div className="wrap">
          <div className="grid gap-6 lg:grid-cols-12">
            <h2 id="market-h" className="h2 lg:col-span-7">
              A $2B market, sized bottom up
            </h2>
            <p className="m-0 text-[length:var(--t-lead)] leading-normal lg:col-span-4 lg:col-start-9 lg:self-end">
              Every tier is priced as hardware as a service at $2,000 a year per seat.
            </p>
          </div>

          <ol className="mt-12 grid list-none gap-6 p-0 max-lg:mt-8 md:grid-cols-3">
            {market.map((m) => (
              <li key={m.tier} className="border-t-2 border-brand-ink pt-5">
                <p className="m-0 font-mono text-[13px] font-medium">{m.tier}</p>
                <p className="mt-2 mb-0 font-display text-[clamp(48px,6vw,88px)] leading-none font-medium tracking-[-0.04em]">
                  <RollingNumber value={m.value} prefix="$" suffix={m.unit} />
                </p>
                <p className="mt-3 mb-0 text-[16px]">{m.note}</p>
              </li>
            ))}
          </ol>

          <div className="mt-16 grid gap-x-6 gap-y-10 border-t-2 border-brand-ink/25 pt-10 max-lg:mt-12 md:grid-cols-2 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <p className="m-0 font-mono text-[13px] font-medium">Where Kineos is</p>
              <p className="h3 mt-3">{status.stage}</p>
              <p className="mt-2 mb-0 max-w-[40ch] text-[16px]">{status.line}</p>
            </div>
            <div className="lg:col-span-4">
              <p className="m-0 font-mono text-[13px] font-medium">Why these buyers pay</p>
              <ul className="mt-3 mb-0 list-none space-y-3 p-0">
                {signals.map((s) => (
                  <li key={s} className="flex gap-3 text-[16px] leading-snug">
                    <svg width="18" height="18" viewBox="0 0 18 18" className="mt-0.5 shrink-0" aria-hidden="true">
                      <path d="M3.5 9.5l3.5 3.5 7.5-8" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    {s}
                  </li>
                ))}
              </ul>
            </div>
            <div className="md:col-span-2 lg:col-span-4">
              <div className="mb-4 grid size-14 place-items-center rounded-full bg-brand-ink font-display text-[20px] font-medium text-brand" aria-hidden="true">
                VS
              </div>
              <div>
                <p className="m-0 font-mono text-[13px] font-medium">{founder.role}</p>
                <p className="h3 mt-1">{founder.name}</p>
                <p className="mt-2 mb-0 text-[16px]">{founder.line}</p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  )
}
