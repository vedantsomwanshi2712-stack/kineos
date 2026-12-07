import { useEffect, useState, useSyncExternalStore } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'

gsap.registerPlugin(ScrollTrigger)

export { gsap, ScrollTrigger }

const mqReduce = typeof window !== 'undefined' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null
const mqFine = typeof window !== 'undefined' ? window.matchMedia('(hover: hover) and (pointer: fine)') : null
const mqPhone = typeof window !== 'undefined' ? window.matchMedia('(max-width: 767px)') : null

function subscribeMQ(mq: MediaQueryList | null) {
  return (cb: () => void) => {
    mq?.addEventListener('change', cb)
    return () => mq?.removeEventListener('change', cb)
  }
}

export const prefersReducedMotion = () => !!mqReduce?.matches
export const isFinePointer = () => !!mqFine?.matches

export function useReducedMotion() {
  return useSyncExternalStore(subscribeMQ(mqReduce), () => !!mqReduce?.matches, () => false)
}
export function useFinePointer() {
  return useSyncExternalStore(subscribeMQ(mqFine), () => !!mqFine?.matches, () => false)
}
export function usePhone() {
  return useSyncExternalStore(subscribeMQ(mqPhone), () => !!mqPhone?.matches, () => false)
}

/* ---- Lenis, driven by the GSAP ticker so ScrollTrigger reads the same frame ---- */

let lenis: Lenis | null = null
let velocity = 0
const velocityListeners = new Set<(v: number) => void>()

export function getLenis() {
  return lenis
}

/** Smoothed scroll velocity in px per frame, signed. */
export function onVelocity(fn: (v: number) => void) {
  velocityListeners.add(fn)
  return () => {
    velocityListeners.delete(fn)
  }
}

export function startSmoothScroll() {
  if (lenis || prefersReducedMotion()) return null
  lenis = new Lenis({ lerp: 0.1, smoothWheel: true, anchors: { offset: 0 }, respectReducedMotion: true })
  lenis.on('scroll', (l: Lenis) => {
    ScrollTrigger.update()
    velocity = l.velocity
  })
  gsap.ticker.add(tick)
  gsap.ticker.lagSmoothing(0)
  return lenis
}

function tick(time: number) {
  lenis?.raf(time * 1000)
  // decay toward zero when the page rests, so skew settles back
  velocity *= 0.9
  if (Math.abs(velocity) < 0.01) velocity = 0
  velocityListeners.forEach((fn) => fn(velocity))
}

export function stopSmoothScroll() {
  gsap.ticker.remove(tick)
  lenis?.destroy()
  lenis = null
}

export function scrollToTarget(target: string | HTMLElement) {
  if (lenis) lenis.scrollTo(target, { duration: 1.2 })
  else {
    const el = typeof target === 'string' ? document.querySelector(target) : target
    el?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
  }
}

/** True once the preloader has handed over to the hero. */
let introDone = false
const introListeners = new Set<() => void>()
export function markIntroDone() {
  introDone = true
  introListeners.forEach((fn) => fn())
}
export function useIntroDone() {
  const [done, setDone] = useState(introDone)
  useEffect(() => {
    if (introDone) setDone(true)
    const fn = () => setDone(true)
    introListeners.add(fn)
    return () => {
      introListeners.delete(fn)
    }
  }, [])
  return done
}

/** Deterministic noise for synthetic sEMG traces. */
export function semgSample(t: number, amp: number, hz: number, seed = 0) {
  // Sum of incommensurate sines shaped like a band-limited burst, with a fast jitter term.
  const s =
    Math.sin(t * hz * 0.71 + seed) * 0.55 +
    Math.sin(t * hz * 1.37 + seed * 2.1) * 0.35 +
    Math.sin(t * hz * 2.93 + seed * 0.7) * 0.25 +
    Math.sin(t * hz * 5.11 + seed * 3.3) * 0.15
  const jitter = Math.sin(t * 997.3 + seed * 13.1) * Math.sin(t * 613.7) * 0.35
  return (s + jitter) * amp
}
