import { useEffect, useRef, useState } from 'react'
import { layers } from '../data/content'
import { gsap, ScrollTrigger, useReducedMotion } from '../lib/motion'

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))

/* Plate artwork, one per layer, drawn on a 400 x 280 board. */
function FabricPlate() {
  return (
    <svg viewBox="0 0 400 280" className="h-full w-full">
      <defs>
        <pattern id="knit" width="8" height="6" patternUnits="userSpaceOnUse">
          <path d="M0 3 Q2 0 4 3 T8 3" fill="none" stroke="rgba(232,238,244,0.16)" strokeWidth="1" />
        </pattern>
      </defs>
      <rect x="2" y="2" width="396" height="276" rx="22" fill="rgba(18,27,39,0.72)" stroke="rgba(232,238,244,0.3)" />
      <rect x="2" y="2" width="396" height="276" rx="22" fill="url(#knit)" />
      <g stroke="#9fe9f4" strokeWidth="5" strokeDasharray="3 3" fill="none">
        <path d="M60 40 L340 240" />
        <path d="M340 40 L60 240" />
        <path d="M200 10 V270" strokeOpacity=".55" />
      </g>
    </svg>
  )
}
function SemgPlate() {
  const pads = [
    [110, 70], [290, 70], [80, 140], [320, 140], [130, 210], [270, 210], [170, 110], [230, 110],
  ]
  return (
    <svg viewBox="0 0 400 280" className="h-full w-full">
      <rect x="2" y="2" width="396" height="276" rx="22" fill="rgba(14,21,32,0.82)" stroke="rgba(63,208,230,0.5)" />
      {pads.map(([x, y], i) => (
        <g key={i}>
          <path d={`M${x} ${y} L200 140`} stroke="rgba(63,208,230,0.35)" strokeWidth="1.5" fill="none" />
          <rect x={x - 16} y={y - 9} width="13" height="18" rx="4" fill="#3fd0e6" />
          <rect x={x + 3} y={y - 9} width="13" height="18" rx="4" fill="#3fd0e6" fillOpacity=".7" />
        </g>
      ))}
      <circle cx="200" cy="140" r="9" fill="#070b12" stroke="#3fd0e6" strokeWidth="2" />
    </svg>
  )
}
function ImuPlate() {
  return (
    <svg viewBox="0 0 400 280" className="h-full w-full">
      <rect x="2" y="2" width="396" height="276" rx="22" fill="rgba(14,21,32,0.82)" stroke="rgba(242,166,90,0.5)" />
      <path d="M200 26 V254" stroke="rgba(242,166,90,0.45)" strokeWidth="2" strokeDasharray="6 5" />
      {[54, 140, 226].map((y) => (
        <g key={y}>
          <rect x="180" y={y - 20} width="40" height="40" rx="6" fill="#1a2330" stroke="#f2a65a" strokeWidth="2" />
          <rect x="192" y={y - 8} width="16" height="16" rx="2" fill="#f2a65a" />
          <path d={`M220 ${y} h38 m-6 -5 l6 5 -6 5`} stroke="#f2a65a" strokeWidth="1.5" fill="none" />
          <path d={`M200 ${y - 20} v-0`} />
        </g>
      ))}
    </svg>
  )
}
function MlPlate() {
  return (
    <svg viewBox="0 0 400 280" className="h-full w-full">
      <rect x="2" y="2" width="396" height="276" rx="22" fill="rgba(14,21,32,0.86)" stroke="rgba(232,238,244,0.4)" />
      <rect x="120" y="70" width="160" height="140" rx="42" fill="#0b1119" stroke="rgba(232,238,244,0.55)" strokeWidth="2" />
      <rect x="168" y="108" width="64" height="64" rx="6" fill="#152030" stroke="#3fd0e6" strokeWidth="1.5" />
      {Array.from({ length: 16 }, (_, i) => (
        <rect key={i} x={176 + (i % 4) * 13} y={116 + Math.floor(i / 4) * 13} width="9" height="9" rx="1.5" fill="#3fd0e6" fillOpacity={0.25 + ((i * 7) % 5) / 8} />
      ))}
      <circle cx="70" cy="140" r="22" fill="none" stroke="rgba(232,238,244,0.5)" strokeWidth="2" />
      <circle cx="330" cy="140" r="22" fill="none" stroke="rgba(232,238,244,0.5)" strokeWidth="2" />
      <circle cx="252" cy="92" r="3.5" fill="#3fd0e6" />
    </svg>
  )
}
const PLATES = [FabricPlate, SemgPlate, ImuPlate, MlPlate]

export default function HardwareExploded() {
  const reduced = useReducedMotion()
  const section = useRef<HTMLElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const overlay = useRef<SVGSVGElement>(null)
  const [active, setActive] = useState(reduced ? layers.length : 0)
  const progress = useRef(reduced ? 1 : 0)

  useEffect(() => {
    const el = section.current!
    const mm = gsap.matchMedia()
    mm.add('(min-width: 1024px) and (prefers-reduced-motion: no-preference)', () => {
      ScrollTrigger.create({
        trigger: el,
        start: 'top top',
        end: () => `+=${window.innerHeight}`,
        pin: true,
        scrub: 0.6,
        onUpdate: (self) => {
          progress.current = self.progress
          // a row lights up the moment its callout snaps into place
          const n = layers.filter((_, i) => self.progress >= 0.32 + i * 0.14).length
          setActive((prev) => (prev === n ? prev : n))
        },
      })
      return () => {
        progress.current = 0
      }
    })
    mm.add('(max-width: 1023px), (prefers-reduced-motion: reduce)', () => {
      progress.current = 1
      setActive(layers.length)
    })
    return () => mm.revert()
  }, [])

  // Each frame: place plates in Z from progress, then route callouts from each plate to its row.
  useEffect(() => {
    const st = stage.current!
    const ov = overlay.current!
    const plates = [...st.querySelectorAll<HTMLElement>('[data-plate]')]
    const anchors = [...st.querySelectorAll<HTMLElement>('[data-anchor]')]
    const rows = [...(section.current!.querySelectorAll<HTMLElement>('[data-row]'))]
    const paths = [...ov.querySelectorAll<SVGPathElement>('path')]
    const dots = [...ov.querySelectorAll<SVGCircleElement>('circle')]
    const tick = () => {
      const p = progress.current
      const spread = clamp((p - 0.05) / 0.45)
      const e = 1 - Math.pow(1 - spread, 3)
      plates.forEach((pl, i) => {
        // fabric is the outer layer, so it sits on top of the stack
        const z = (1.5 - i) * (14 + 92 * e)
        pl.style.transform = `translate3d(0,0,${z.toFixed(1)}px)`
      })
      const o = ov.getBoundingClientRect()
      const wide = window.innerWidth >= 1024
      anchors.forEach((a, i) => {
        const path = paths[i]
        const dot = dots[i]
        const row = rows[i]
        if (!wide || !row) {
          path.style.opacity = '0'
          dot.style.opacity = '0'
          return
        }
        const ar = a.getBoundingClientRect()
        const rr = row.getBoundingClientRect()
        const ax = ar.left - o.left
        const ay = ar.top - o.top
        const tx = rr.left - o.left - 16
        const ty = rr.top - o.top + 14
        const mx = ax + (tx - ax) * 0.55
        path.setAttribute('d', `M${ax.toFixed(1)} ${ay.toFixed(1)} L${mx.toFixed(1)} ${ay.toFixed(1)} L${(mx + 18).toFixed(1)} ${ty.toFixed(1)} L${tx.toFixed(1)} ${ty.toFixed(1)}`)
        // each callout draws in its own slice of the scroll, then snaps
        const local = clamp((p - (0.22 + i * 0.14)) / 0.1)
        const snap = local >= 1 ? 1 : local * local
        path.style.strokeDashoffset = String(1 - snap)
        path.style.opacity = '1'
        dot.setAttribute('cx', ax.toFixed(1))
        dot.setAttribute('cy', ay.toFixed(1))
        dot.style.opacity = String(Math.min(1, local * 3))
      })
    }
    gsap.ticker.add(tick)
    tick()
    return () => gsap.ticker.remove(tick)
  }, [reduced])

  return (
    <section ref={section} id="hardware" aria-labelledby="hardware-h" className="overflow-hidden" style={{ ['--h' as string]: 1 }}>
      <div className="wrap">
        <div className="grid gap-6 lg:grid-cols-12">
          <h2 id="hardware-h" className="h2 lg:col-span-7">
            Four layers in one compression shirt
          </h2>
          <p className="lead m-0 lg:col-span-4 lg:col-start-9 lg:self-end">
            Everything below is a prototype target. The pod clips onto the seam junction and comes off for washing.
          </p>
        </div>

        <div className="relative mt-12 grid gap-10 max-lg:mt-8 lg:grid-cols-12">
          <div
            ref={stage}
            className="relative h-[min(56svh,520px)] lg:col-span-6 max-lg:h-[340px] max-sm:h-[300px]"
            style={{ perspective: '1400px' }}
            role="img"
            aria-label="An exploded view of the shirt: the compression fabric with its seams at the bottom, the sEMG electrode array above it, three IMU modules along the spine, and the processing pod on top."
            data-cursor-label="Inspect layers"
          >
            <div
              className="absolute top-1/2 left-1/2 h-[260px] w-[372px] max-sm:h-[168px] max-sm:w-[240px]"
              style={{ transformStyle: 'preserve-3d', transform: 'translate(-50%,-50%) rotateX(58deg) rotateZ(-36deg)' }}
            >
              {PLATES.map((Plate, i) => (
                <div
                  key={layers[i].id}
                  data-plate
                  className="absolute inset-0 transition-opacity duration-300"
                  style={{ transformStyle: 'preserve-3d', opacity: active === 0 || active > i ? 1 : 0.35 }}
                >
                  <Plate />
                  <span data-anchor className="absolute top-[18%] right-[-2px] size-px" />
                </div>
              ))}
            </div>
          </div>

          <ol className="m-0 list-none space-y-0 p-0 lg:col-span-5 lg:col-start-8">
            {layers.map((l, i) => {
              const on = active > i
              return (
                <li
                  key={l.id}
                  data-row
                  className="border-b border-line py-4 first:pt-0 transition-opacity duration-300"
                >
                  <div className="flex items-baseline gap-4">
                    <span className="t-label tabular transition-colors" style={{ color: on ? 'var(--color-accent)' : undefined }}>0{i + 1}</span>
                    <h3 className="t-card">{l.name}</h3>
                  </div>
                  <p className="mt-1 mb-0 text-text">{l.deck}</p>
                  <dl className="mt-3 mb-0 grid grid-cols-3 gap-x-4 font-mono text-[13px] leading-5 max-sm:grid-cols-1 max-sm:gap-y-2">
                    {l.specs.map(([k, v]) => (
                      <div key={k}>
                        <dt className="text-muted">{k}</dt>
                        <dd className="m-0 text-ink">{v}</dd>
                      </div>
                    ))}
                  </dl>
                </li>
              )
            })}
          </ol>

          <svg ref={overlay} className="pointer-events-none absolute inset-0 h-full w-full max-lg:hidden" aria-hidden="true">
            {layers.map((l) => (
              <path key={l.id} pathLength={1} strokeDasharray="1" strokeDashoffset="1" fill="none" stroke="#3fd0e6" strokeOpacity=".7" strokeWidth="1" />
            ))}
            {layers.map((l) => (
              <circle key={l.id} r="3.5" fill="#3fd0e6" />
            ))}
          </svg>
        </div>
      </div>
    </section>
  )
}
