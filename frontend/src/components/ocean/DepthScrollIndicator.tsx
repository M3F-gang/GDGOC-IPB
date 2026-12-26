import { useState } from 'react'
import { motion, useMotionValueEvent, useScroll, useSpring, useTransform } from 'framer-motion'

const MARKS = [
  { at: 0, label: '0m' },
  { at: 0.34, label: '20m' },
  { at: 0.67, label: '50m' },
  { at: 1, label: '100m' },
]

export function DepthScrollIndicator() {
  const { scrollYProgress } = useScroll()
  const smooth = useSpring(scrollYProgress, { stiffness: 120, damping: 28, mass: 0.4 })
  const depthText = useTransform(smooth, (value) => `${Math.round(value * 100)}m`)
  const dotTop = useTransform(smooth, (value) => `${value * 100}%`)
  const [activeIndex, setActiveIndex] = useState(0)

  useMotionValueEvent(scrollYProgress, 'change', (value) => {
    const next = value >= 0.85 ? 3 : value >= 0.5 ? 2 : value >= 0.2 ? 1 : 0
    setActiveIndex((prev) => (prev === next ? prev : next))
  })

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed top-1/2 right-4 z-40 hidden -translate-y-1/2 min-[1400px]:block"
    >
      <div className="rounded-full bg-[#071E3D]/85 px-3 py-4 text-center shadow-lg ring-1 ring-white/10">
        <p className="tb-mono mb-2 text-[9px] font-semibold tracking-wider text-[#8FB6D1] uppercase">
          Kedalaman
        </p>
        <div className="relative mx-auto h-44 w-px bg-white/20">
          <motion.span
            style={{ top: dotTop }}
            className="absolute left-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#4FD1E5] shadow-[0_0_0_4px_rgba(79,209,229,0.2)]"
          />
          {MARKS.map((mark, index) => (
            <span
              key={mark.label}
              style={{ top: `${mark.at * 100}%` }}
              className={`tb-mono absolute right-3 -translate-y-1/2 text-[10px] font-semibold transition-colors ${
                index === activeIndex ? 'text-white' : 'text-[#7FA3BF]'
              }`}
            >
              {mark.label}
            </span>
          ))}
        </div>
        <motion.p className="tb-mono mt-2 text-[11px] font-bold text-[#7DD3E8]">
          {depthText}
        </motion.p>
      </div>
    </div>
  )
}
