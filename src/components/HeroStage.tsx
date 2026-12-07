import { useEffect, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import TorsoScene, { type Node } from './TorsoScene'
import { useReducedMotion } from '../lib/motion'

/** The WebGL canvas for the hero. Renders only while the hero is on screen. */
export default function HeroStage({ onNode }: { onNode: (n: Node | null) => void }) {
  const reduced = useReducedMotion()
  const wrap = useRef<HTMLDivElement>(null)
  const pointer = useRef({ x: 0, y: 0 })
  const [visible, setVisible] = useState(true)

  useEffect(() => {
    const el = wrap.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { rootMargin: '100px' })
    io.observe(el)
    const move = (e: PointerEvent) => {
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1
      pointer.current.y = (e.clientY / window.innerHeight) * 2 - 1
    }
    window.addEventListener('pointermove', move, { passive: true })
    return () => {
      io.disconnect()
      window.removeEventListener('pointermove', move)
    }
  }, [])

  return (
    <div ref={wrap} className="absolute inset-0">
      <Canvas
        dpr={[1, 1.5]}
        frameloop={reduced ? 'demand' : visible ? 'always' : 'never'}
        camera={{ position: [0, 0.05, 4.2], fov: 32 }}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
        fallback={null}
        style={{ touchAction: 'pan-y' }}
      >
        <TorsoScene pointer={pointer} still={reduced} onNode={onNode} />
      </Canvas>
    </div>
  )
}
