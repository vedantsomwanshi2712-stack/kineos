# Kineos

Website for Kineos, a smart compression shirt for lifting: sEMG muscle sensors, spine IMUs and an on-device model, read live by physiotherapists and remote coaches.

Live: https://vedantsomwanshi2712-stack.github.io/kineos/

## Stack

Vite, React 19, TypeScript, Tailwind CSS 4, GSAP with ScrollTrigger, Motion (Framer Motion, imported from `motion/react`), Lenis, Three.js with React Three Fiber.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173/kineos/
npm run build      # typecheck and build into dist/
npm run preview    # serve dist/ at http://localhost:4173/kineos/
```

Node 22 or later.

## Deploy

Every push to `main` runs `.github/workflows/deploy.yml`, which builds the site and publishes `dist/` to GitHub Pages. In the repo, **Settings → Pages → Source** must be **GitHub Actions**.

The site is served from `/kineos/`, set as `base` in `vite.config.ts`. If the repo is renamed, change `base` to match.

## Waitlist signups

The form posts to Formspree when a form id is set, and otherwise tells visitors signups are not open yet. To turn it on:

1. Make a free form at https://formspree.io and copy its id (the part after `/f/`).
2. In the repo: **Settings → Secrets and variables → Actions → Variables → New repository variable**, name `VITE_FORMSPREE_ID`, value the id.
3. Re-run the deploy workflow.

## Where things are

| Section | File |
|---|---|
| Copy, specs and figures (all in one place) | `src/data/content.ts` |
| Sensor calibration preloader | `src/components/Preloader.tsx` |
| Hero and 3D shirt | `src/components/Hero3D.tsx`, `HeroStage.tsx`, `TorsoScene.tsx` |
| Pinned telemetry narrative | `src/components/TelemetryScroll.tsx` |
| Exploded hardware layers | `src/components/HardwareExploded.tsx` |
| Telemetry simulator | `src/components/LiveSimulator.tsx` |
| Buyers bento, market band, founder | `src/components/BentoSection.tsx` |
| Waitlist, ticker, wordmark | `src/components/Footer.tsx` |
| Lenis and GSAP setup, reduced motion | `src/lib/motion.ts` |
| Custom cursor | `src/components/Cursor.tsx`, `src/lib/cursor.ts` |

Specs in `content.ts` marked as targets are prototype targets, not measurements; update them as the hardware firms up.
