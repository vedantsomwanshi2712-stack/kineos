import { useEffect, useRef, useState, type FormEvent } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { nav, PRIMARY_ACTION, ticker } from '../data/content'
import { gsap, onVelocity, prefersReducedMotion, ScrollTrigger, useReducedMotion } from '../lib/motion'
import { Arrow, ScrollLink } from './ui'

// Set VITE_FORMSPREE_ID at build time (a Formspree form id) to store signups.
const FORM_ID = import.meta.env.VITE_FORMSPREE_ID as string | undefined
const ENDPOINT = FORM_ID ? `https://formspree.io/f/${FORM_ID}` : null

type Status = 'idle' | 'sending' | 'sent' | 'error'

function WaitlistForm() {
  const [status, setStatus] = useState<Status>('idle')
  const [errors, setErrors] = useState<{ email?: string; role?: string }>({})
  const emailRef = useRef<HTMLInputElement>(null)

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = e.currentTarget
    const data = new FormData(form)
    const email = String(data.get('email') || '').trim()
    const role = String(data.get('role') || '')
    const next: typeof errors = {}
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) next.email = 'Write an email address with an @, like name@clinic.com'
    if (!role) next.role = 'Choose who you are, so the first demo fits your work'
    setErrors(next)
    if (Object.keys(next).length) {
      if (next.email) emailRef.current?.focus()
      return
    }
    if (!ENDPOINT) {
      setStatus('error')
      return
    }
    setStatus('sending')
    try {
      const res = await fetch(ENDPOINT, { method: 'POST', headers: { Accept: 'application/json', 'Content-Type': 'application/json' }, body: JSON.stringify({ email, role }) })
      if (!res.ok) throw new Error(String(res.status))
      setStatus('sent')
      form.reset()
    } catch {
      setStatus('error')
    }
  }

  const sent = status === 'sent'
  return (
    <form id="waitlist" onSubmit={submit} noValidate className="grid gap-4 md:grid-cols-12 md:items-start" aria-describedby="wl-status">
      <div className="md:col-span-5">
        <label htmlFor="wl-email" className="mb-2 block text-[14px] text-text">
          Work email
        </label>
        <input
          ref={emailRef}
          id="wl-email"
          name="email"
          type="email"
          autoComplete="email"
          aria-invalid={!!errors.email}
          aria-describedby={errors.email ? 'wl-email-err' : undefined}
          disabled={sent}
          className="h-12 w-full rounded-[var(--radius-sm)] border border-line bg-bg px-4 text-[16px] text-ink outline-none transition-colors focus:border-accent aria-[invalid=true]:border-warn"
        />
        {errors.email && (
          <p id="wl-email-err" className="mt-2 mb-0 text-[14px] text-warn">
            {errors.email}
          </p>
        )}
      </div>
      <div className="md:col-span-3">
        <label htmlFor="wl-role" className="mb-2 block text-[14px] text-text">
          You are a
        </label>
        <select
          id="wl-role"
          name="role"
          defaultValue=""
          aria-invalid={!!errors.role}
          aria-describedby={errors.role ? 'wl-role-err' : undefined}
          disabled={sent}
          className="h-12 w-full rounded-[var(--radius-sm)] border border-line bg-bg px-3 text-[16px] text-ink outline-none focus:border-accent aria-[invalid=true]:border-warn"
        >
          <option value="" disabled>
            Choose one
          </option>
          <option>Physiotherapist</option>
          <option>Strength coach</option>
          <option>Athlete</option>
          <option>Investor or partner</option>
        </select>
        {errors.role && (
          <p id="wl-role-err" className="mt-2 mb-0 text-[14px] text-warn">
            {errors.role}
          </p>
        )}
      </div>
      <div className="md:col-span-4 md:pt-[30px]">
        <motion.button
          layout
          type="submit"
          disabled={status === 'sending' || sent}
          data-cursor="magnetic"
          aria-label={sent ? 'Added to the waitlist' : PRIMARY_ACTION}
          className="btn btn--primary h-12 overflow-hidden"
          style={{ borderRadius: 999, width: sent ? 48 : '100%', padding: sent ? 0 : undefined }}
          transition={{ type: 'spring', stiffness: 380, damping: 32 }}
        >
          <AnimatePresence mode="wait" initial={false}>
            {sent ? (
              <motion.svg key="tick" width="22" height="22" viewBox="0 0 24 24" fill="none" initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }}>
                <motion.path
                  d="M5 12.5l4.2 4.2L19 7"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.45, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
                />
              </motion.svg>
            ) : (
              <motion.span key="label" className="inline-flex items-center gap-2.5" exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.15 }}>
                {status === 'sending' ? 'Sending' : PRIMARY_ACTION} <Arrow />
              </motion.span>
            )}
          </AnimatePresence>
        </motion.button>
      </div>
      <p id="wl-status" role="status" className="m-0 min-h-6 text-[15px] text-text md:col-span-12">
        {sent && 'You are on the waitlist. One email when the first prototype is ready to demo, nothing else.'}
        {status === 'error' &&
          (ENDPOINT
            ? 'That did not send. Your email is still in the field: try again in a minute.'
            : 'Signups are not open on this page yet, so nothing was sent. Check back soon.')}
        {status === 'idle' && 'One email when the first prototype is ready to demo.'}
      </p>
    </form>
  )
}

function Ticker() {
  const reduced = useReducedMotion()
  const track = useRef<HTMLDivElement>(null)
  const [paused, setPaused] = useState(false)
  useEffect(() => {
    const el = track.current
    if (!el || reduced) return
    let x = 0
    let boost = 0
    let skew = 0
    const setX = gsap.quickSetter(el, 'x', 'px')
    const setSkew = gsap.quickSetter(el, 'skewX', 'deg')
    const off = onVelocity((v) => {
      boost = v
    })
    const tick = (_t: number, dt: number) => {
      const half = el.scrollWidth / 2
      if (!paused) x -= (dt / 1000) * 40 + Math.abs(boost) * 0.6
      if (x <= -half) x += half
      setX(x)
      skew += (Math.max(-12, Math.min(12, -boost * 0.5)) - skew) * 0.12
      setSkew(skew)
    }
    gsap.ticker.add(tick)
    return () => {
      gsap.ticker.remove(tick)
      off()
    }
  }, [paused, reduced])

  const items = [...ticker, ...ticker]
  return (
    <div className="relative flex items-center gap-4 border-y border-line py-4">
      <div className="min-w-0 flex-1 overflow-hidden" aria-label="Prototype target specs" role="group">
        <div ref={track} className={`flex w-max gap-10 font-mono text-[14px] whitespace-nowrap text-text will-change-transform ${reduced ? 'flex-wrap w-auto gap-x-8 gap-y-2' : ''}`}>
          {(reduced ? ticker : items).map((t, i) => (
            <span key={i} aria-hidden={i >= ticker.length} className="inline-flex items-center gap-3">
              <i className="inline-block size-1.5 rounded-full bg-accent" />
              {t}
            </span>
          ))}
        </div>
      </div>
      {!reduced && (
        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          aria-label={paused ? 'Play the spec ticker' : 'Pause the spec ticker'}
          className="grid size-11 shrink-0 place-items-center rounded-full border border-line text-ink"
        >
          {paused ? (
            <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M3 1.5v9l7-4.5z" fill="currentColor" /></svg>
          ) : (
            <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M3 1.5h2v9H3zM7 1.5h2v9H7z" fill="currentColor" /></svg>
          )}
        </button>
      )}
    </div>
  )
}

/** KINEOS set across the viewport; its letters spread apart as the footer scrolls in. */
function Wordmark() {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current!
    if (prefersReducedMotion()) return
    const letters = [...el.querySelectorAll<HTMLElement>('[data-letter]')]
    const ctx = gsap.context(() => {
      gsap.fromTo(
        letters,
        { x: (i) => (i - (letters.length - 1) / 2) * -28, yPercent: 18, opacity: 0.35 },
        {
          x: 0,
          yPercent: 0,
          opacity: 1,
          ease: 'none',
          scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom bottom', scrub: true },
        },
      )
    }, el)
    return () => ctx.revert()
  }, [])
  return (
    <div ref={ref} className="select-none" aria-hidden="true">
      <div className="flex justify-between font-display text-[clamp(72px,19.5vw,280px)] leading-[0.8] font-medium tracking-[-0.04em] text-ink">
        {['K', 'I', 'N', 'E', 'O', 'S'].map((ch, i) =>
          ch === 'O' ? (
            <span key={i} data-letter className="relative inline-grid w-[0.78em] place-items-center">
              <svg viewBox="0 0 100 100" className="h-[0.74em] w-[0.74em]">
                <circle cx="50" cy="50" r="43" fill="none" stroke="currentColor" strokeWidth="11" />
                <circle cx="50" cy="50" r="10" fill="#3fd0e6" />
              </svg>
            </span>
          ) : (
            <span key={i} data-letter className="inline-block">
              {ch}
            </span>
          ),
        )}
      </div>
    </div>
  )
}

export default function Footer() {
  useEffect(() => {
    // footer height changes once fonts settle; keep triggers measured
    const id = setTimeout(() => ScrollTrigger.refresh(), 600)
    return () => clearTimeout(id)
  }, [])
  return (
    <footer id="contact" className="closing bg-bg" aria-labelledby="close-h">
      <div className="wrap flex flex-col gap-12">
        <div>
          <div className="grid gap-6 lg:grid-cols-12">
            <h2 id="close-h" className="h2 lg:col-span-7">
              The Kineos waitlist for coaches and physios
            </h2>
            <p className="lead m-0 lg:col-span-4 lg:col-start-9 lg:self-end">Prototype demos go to physiotherapists and strength coaches first.</p>
          </div>
          <div className="mt-10 rounded-[var(--radius-lg)] border border-line bg-surface p-8 max-sm:p-6">
            <WaitlistForm />
          </div>
        </div>

        <Ticker />
        <Wordmark />

        <div className="grid gap-8 md:grid-cols-12">
          <nav aria-label="Footer" className="md:col-span-6">
            <h3 className="t-label m-0 mb-3">Page</h3>
            <ul className="m-0 flex list-none flex-wrap gap-x-6 gap-y-2 p-0">
              {nav.map((n) => (
                <li key={n.href}>
                  <ScrollLink href={n.href} className="link inline-flex min-h-11 items-center text-[15px]">
                    {n.label}
                  </ScrollLink>
                </li>
              ))}
            </ul>
          </nav>
          <div className="md:col-span-5 md:col-start-8">
            <h3 className="t-label m-0 mb-3">Company</h3>
            <p className="m-0 text-[15px] text-text">Kineos, in R&D. Founded by Vedant Somwanshi, IIT Delhi.</p>
          </div>
          <p className="t-label m-0 border-t border-line pt-6 md:col-span-12">© {new Date().getFullYear()} Kineos. Specs on this page are prototype targets.</p>
        </div>
      </div>
    </footer>
  )
}
