import { useEffect, useState } from 'react'
import { nav, PRIMARY_ACTION } from '../data/content'
import { getLenis } from '../lib/motion'
import { ScrollLink } from './ui'

export function Logo({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex items-center font-display text-[20px] font-medium tracking-[0.18em] ${className}`}>
      KINE
      <svg viewBox="0 0 100 100" className="mx-[0.06em] h-[0.78em] w-[0.78em]" aria-hidden="true">
        <circle cx="50" cy="50" r="42" fill="none" stroke="currentColor" strokeWidth="12" />
        <circle cx="50" cy="50" r="12" fill="#3fd0e6" />
      </svg>
      S
    </span>
  )
}

export default function Nav() {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const l = getLenis()
    if (open) l?.stop()
    else l?.start()
    document.documentElement.style.overflow = open ? 'hidden' : ''
  }, [open])

  return (
    <header className="fixed inset-x-0 top-0 z-50 h-[var(--nav)] border-b border-line bg-bg">
      <div className="wrap flex h-full items-center justify-between gap-6">
        <a className="skip-link" href="#problem">
          Skip to content
        </a>
        <ScrollLink href="#top" aria-label="Kineos, back to top" className="text-ink no-underline" data-cursor="magnetic">
          <Logo />
        </ScrollLink>
        <nav aria-label="Main" className="max-lg:hidden">
          <ul className="m-0 flex list-none gap-8 p-0">
            {nav.map((n) => (
              <li key={n.href}>
                <ScrollLink href={n.href} className="nav-link text-[15px] font-medium text-text no-underline hover:text-ink">
                  {n.label}
                </ScrollLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex items-center gap-3">
          <ScrollLink href="#waitlist" className="btn btn--primary max-sm:hidden">
            {PRIMARY_ACTION}
          </ScrollLink>
          <button
            type="button"
            className="btn size-11 p-0 lg:hidden"
            aria-expanded={open}
            aria-controls="menu-sheet"
            aria-label={open ? 'Close the menu' : 'Open the menu'}
            onClick={() => setOpen((o) => !o)}
          >
            <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
              {open ? <path d="M3 3l12 12M15 3L3 15" stroke="currentColor" strokeWidth="1.6" /> : <path d="M2 5h14M2 13h14" stroke="currentColor" strokeWidth="1.6" />}
            </svg>
          </button>
        </div>
      </div>
      {open && (
        <div id="menu-sheet" className="fixed inset-x-0 top-[var(--nav)] bottom-0 bg-bg lg:hidden" onClick={() => setOpen(false)}>
          <ul className="wrap m-0 mx-auto list-none p-0 pt-4">
            {nav.map((n) => (
              <li key={n.href} className="border-b border-line">
                <ScrollLink href={n.href} className="flex h-14 items-center font-display text-[24px] text-ink no-underline">
                  {n.label}
                </ScrollLink>
              </li>
            ))}
            <li className="pt-6">
              <ScrollLink href="#waitlist" className="btn btn--primary w-full">
                {PRIMARY_ACTION}
              </ScrollLink>
            </li>
          </ul>
        </div>
      )}
    </header>
  )
}
