import { useEffect, useRef, useState } from 'react'
import { prefersReducedMotion } from '../lib/motion'

/**
 * A number whose digits roll up from zero when it first enters the viewport.
 * The final value is the accessible text throughout.
 */
export default function RollingNumber({ value, prefix = '', suffix = '', className = '' }: { value: number; prefix?: string; suffix?: string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const [on, setOn] = useState(() => prefersReducedMotion())
  const text = value.toLocaleString('en-US')

  useEffect(() => {
    if (on) return
    const el = ref.current!
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setOn(true)
          io.disconnect()
        }
      },
      { threshold: 0.6 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [on])

  let d = 0
  return (
    <span ref={ref} className={`inline-flex items-start leading-none tabular ${className}`} aria-label={`${prefix}${text}${suffix}`}>
      <span aria-hidden="true" className="inline-block h-[1em] leading-none">{prefix}</span>
      {[...text].map((ch, i) => {
        if (!/\d/.test(ch)) return <span key={i} aria-hidden="true" className="inline-block h-[1em] leading-none">{ch}</span>
        const digit = Number(ch)
        const idx = d++
        return (
          <span key={i} aria-hidden="true" className="relative inline-block h-[1em] overflow-hidden leading-none" style={{ width: '0.62em' }}>
            <span
              className="absolute inset-x-0 top-0 flex flex-col"
              style={{
                transform: `translateY(${on ? -digit * 10 : 0}%)`,
                transition: `transform 1.4s cubic-bezier(0.22,1,0.36,1) ${idx * 90}ms`,
              }}
            >
              {Array.from({ length: 10 }, (_, n) => (
                <span key={n} className="block h-[1em] text-center leading-none">
                  {n}
                </span>
              ))}
            </span>
          </span>
        )
      })}
      <span aria-hidden="true" className="inline-block h-[1em] leading-none">{suffix}</span>
    </span>
  )
}
