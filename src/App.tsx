import { useEffect } from 'react'
import Preloader from './components/Preloader'
import Nav from './components/Nav'
import Cursor from './components/Cursor'
import Hero3D from './components/Hero3D'
import TelemetryScroll from './components/TelemetryScroll'
import HardwareExploded from './components/HardwareExploded'
import LiveSimulator from './components/LiveSimulator'
import BentoSection from './components/BentoSection'
import Footer from './components/Footer'
import { ScrollTrigger, startSmoothScroll, stopSmoothScroll } from './lib/motion'

export default function App() {
  useEffect(() => {
    startSmoothScroll()
    const refresh = () => ScrollTrigger.refresh()
    document.fonts?.ready.then(refresh)
    window.addEventListener('load', refresh)
    return () => {
      window.removeEventListener('load', refresh)
      stopSmoothScroll()
    }
  }, [])

  return (
    <>
      <Preloader />
      <Cursor />
      <Nav />
      <main id="main">
        <Hero3D />
        <TelemetryScroll />
        <HardwareExploded />
        <LiveSimulator />
        <BentoSection />
      </main>
      <Footer />
    </>
  )
}
