import { useEffect, useRef, useState } from 'react'
import { gsap, useFinePointer, useReducedMotion } from '../lib/motion'
import { setCursor, subscribeCursor, type CursorMode } from '../lib/cursor'

/**
 * A dot that tracks the pointer exactly and a ring that trails it. Over a button the ring
 * wraps the button (magnetic); over inspectable or draggable modules it becomes a labelled pill.
 * Only for a fine pointer with motion allowed; the system cursor stays everywhere else.
 */
export default function Cursor() {
  const fine = useFinePointer()
  const reduced = useReducedMotion()
  const enabled = fine && !reduced
  const dot = useRef<HTMLDivElement>(null)
  const ring = useRef<HTMLDivElement>(null)
  const [mode, setMode] = useState<CursorMode>('default')
  const [label, setLabel] = useState<string | null>(null)

  useEffect(() => {
    if (!enabled) return
    document.documentElement.classList.add('has-cursor')
    const d = dot.current!
    const r = ring.current!
    const dx = gsap.quickSetter(d, 'x', 'px')
    const dy = gsap.quickSetter(d, 'y', 'px')
    const rx = gsap.quickTo(r, 'x', { duration: 0.35, ease: 'power3.out' })
    const ry = gsap.quickTo(r, 'y', { duration: 0.35, ease: 'power3.out' })
    let target: HTMLElement | null = null

    d.style.opacity = r.style.opacity = '0'
    const move = (e: PointerEvent) => {
      if (d.style.opacity === '0') d.style.opacity = r.style.opacity = '1'
      dx(e.clientX)
      dy(e.clientY)
      if (target) {
        const b = target.getBoundingClientRect()
        // ring sits on the button, nudged toward the pointer
        rx(b.left + b.width / 2 + (e.clientX - (b.left + b.width / 2)) * 0.15)
        ry(b.top + b.height / 2 + (e.clientY - (b.top + b.height / 2)) * 0.15)
      } else {
        rx(e.clientX)
        ry(e.clientY)
      }
    }
    const over = (e: PointerEvent) => {
      const el = (e.target as HTMLElement).closest<HTMLElement>('[data-cursor="magnetic"], a, button, [role="switch"], input[type="range"], [data-cursor-label]')
      if (!el) {
        target = null
        if (getModeFromStore() !== 'inspect' && getModeFromStore() !== 'drag') setCursor({ mode: 'default', label: null })
        return
      }
      if (el.matches('input[type="range"]')) return
      if (el.dataset.cursorLabel) {
        target = null
        setCursor({ mode: 'inspect', label: el.dataset.cursorLabel })
        return
      }
      target = el
      const b = el.getBoundingClientRect()
      r.style.setProperty('--w', `${b.width + 14}px`)
      r.style.setProperty('--h', `${b.height + 14}px`)
      setCursor({ mode: 'magnetic', label: null })
    }
    const out = (e: PointerEvent) => {
      const to = e.relatedTarget as HTMLElement | null
      if (!to || !to.closest?.('[data-cursor="magnetic"], a, button, [role="switch"], [data-cursor-label]')) {
        target = null
        if (getModeFromStore() === 'magnetic') setCursor({ mode: 'default', label: null })
      }
      if (!to) d.style.opacity = r.style.opacity = '0'
    }
    const enter = () => {
      d.style.opacity = r.style.opacity = '1'
    }
    let current: CursorMode = 'default'
    const getModeFromStore = () => current
    const off = subscribeCursor((s) => {
      current = s.mode
      setMode(s.mode)
      setLabel(s.label)
    })
    const down = () => gsap.to(r, { scale: 0.86, duration: 0.09 })
    const up = () => gsap.to(r, { scale: 1, duration: 0.2 })
    window.addEventListener('pointermove', move, { passive: true })
    document.addEventListener('pointerover', over)
    document.addEventListener('pointerout', out)
    document.addEventListener('pointerenter', enter)
    document.documentElement.addEventListener('pointerenter', enter)
    window.addEventListener('pointerdown', down)
    window.addEventListener('pointerup', up)
    return () => {
      document.documentElement.classList.remove('has-cursor')
      window.removeEventListener('pointermove', move)
      document.removeEventListener('pointerover', over)
      document.removeEventListener('pointerout', out)
      document.removeEventListener('pointerenter', enter)
      document.documentElement.removeEventListener('pointerenter', enter)
      window.removeEventListener('pointerdown', down)
      window.removeEventListener('pointerup', up)
      off()
    }
  }, [enabled])

  if (!enabled) return null
  const pill = mode === 'inspect' || mode === 'drag'
  return (
    <div className="pointer-events-none fixed inset-0 z-[200]" aria-hidden="true">
      <div ref={dot} className="absolute top-0 left-0 size-1.5 -translate-1/2 rounded-full bg-accent" style={{ visibility: pill ? 'hidden' : 'visible' }} />
      <div ref={ring} className="absolute top-0 left-0">
        <div
          className="-translate-1/2 flex items-center justify-center border font-mono text-[12px] whitespace-nowrap transition-[width,height,border-radius,background-color,border-color] duration-200 ease-[var(--ease-out)]"
          style={{
            width: mode === 'magnetic' ? 'var(--w, 56px)' : pill ? 'auto' : 34,
            height: mode === 'magnetic' ? 'var(--h, 56px)' : pill ? 30 : 34,
            padding: pill ? '0 12px' : 0,
            borderRadius: 999,
            borderColor: mode === 'magnetic' ? 'rgba(63,208,230,0.9)' : pill ? 'transparent' : 'rgba(232,238,244,0.45)',
            background: pill ? '#3fd0e6' : 'transparent',
            color: '#070b12',
          }}
        >
          {pill ? label ?? (mode === 'drag' ? 'Drag' : 'Inspect') : null}
        </div>
      </div>
    </div>
  )
}
