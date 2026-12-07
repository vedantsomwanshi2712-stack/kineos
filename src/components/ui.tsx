import { useEffect, useRef, type AnchorHTMLAttributes, type ReactNode } from 'react'
import { gsap, isFinePointer, prefersReducedMotion, scrollToTarget } from '../lib/motion'

/** Arrow glyph used on the primary action. */
export function Arrow() {
  return (
    <svg className="arrow" width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M3 8h9m-3.5-4L12.5 8 8.5 12" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

type MagneticProps = AnchorHTMLAttributes<HTMLAnchorElement> & {
  strength?: number
  children: ReactNode
}

/**
 * A link that leans toward the pointer while it is within 80px of it, then springs back.
 * In-page hrefs scroll with Lenis. Fine pointer only; still under reduced motion.
 */
export function MagneticLink({ strength = 0.35, children, href, onClick, ...rest }: MagneticProps) {
  const ref = useRef<HTMLAnchorElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el || !isFinePointer() || prefersReducedMotion()) return
    const xTo = gsap.quickTo(el, 'x', { duration: 0.5, ease: 'power3.out' })
    const yTo = gsap.quickTo(el, 'y', { duration: 0.5, ease: 'power3.out' })
    const inner = el.querySelector<HTMLElement>('[data-mag-inner]')
    const ixTo = inner ? gsap.quickTo(inner, 'x', { duration: 0.5, ease: 'power3.out' }) : null
    const iyTo = inner ? gsap.quickTo(inner, 'y', { duration: 0.5, ease: 'power3.out' }) : null
    const reach = 80

    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect()
      const cx = r.left + r.width / 2
      const cy = r.top + r.height / 2
      const dx = e.clientX - cx
      const dy = e.clientY - cy
      const inside = Math.abs(dx) < r.width / 2 + reach && Math.abs(dy) < r.height / 2 + reach
      if (inside) {
        xTo(dx * strength)
        yTo(dy * strength)
        ixTo?.(dx * strength * 0.4)
        iyTo?.(dy * strength * 0.4)
      } else {
        xTo(0)
        yTo(0)
        ixTo?.(0)
        iyTo?.(0)
      }
    }
    window.addEventListener('pointermove', move, { passive: true })
    return () => window.removeEventListener('pointermove', move)
  }, [strength])

  return (
    <a
      ref={ref}
      href={href}
      data-cursor="magnetic"
      onClick={(e) => {
        onClick?.(e)
        if (!e.defaultPrevented && href?.startsWith('#')) {
          e.preventDefault()
          scrollToTarget(href)
          history.replaceState(null, '', href)
        }
      }}
      {...rest}
    >
      <span data-mag-inner className="inline-flex items-center gap-2.5">
        {children}
      </span>
    </a>
  )
}

/** In-page link that scrolls with Lenis. */
export function ScrollLink({ href, onClick, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement>) {
  return (
    <a
      href={href}
      onClick={(e) => {
        onClick?.(e)
        if (!e.defaultPrevented && href?.startsWith('#')) {
          e.preventDefault()
          scrollToTarget(href)
          history.replaceState(null, '', href)
        }
      }}
      {...rest}
    />
  )
}

/**
 * Splits text into words and characters for a staggered entrance. The readable text stays on
 * the parent as aria-label; the pieces are hidden from assistive tech.
 */
export function SplitChars({ text }: { text: string }) {
  const words = text.split(' ')
  let i = 0
  return (
    <>
      {words.map((w, wi) => (
        <span key={wi} aria-hidden="true" className="inline-block overflow-hidden pb-[0.08em] -mb-[0.08em] align-top">
          {[...w].map((ch) => (
            <span key={i} data-char style={{ ['--i' as string]: i++ }} className="inline-block will-change-transform">
              {ch}
            </span>
          ))}
          {wi < words.length - 1 ? <span className="inline-block">&nbsp;</span> : null}
        </span>
      ))}
    </>
  )
}
