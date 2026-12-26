import { useRef } from 'react'
import { motion, useScroll, useTransform } from 'framer-motion'

interface ParallaxWaveDividerProps {
  fill: string
  backA?: string
  backB?: string
  backgroundColor?: string
  className?: string
}

// Seamless periodic paths (exact matching y & tangent every 720px / 480px across 2880px width)
const WAVE_BACK =
  'M0 44 c180 -28 540 28 720 0 c180 -28 540 28 720 0 c180 -28 540 28 720 0 c180 -28 540 28 720 0 V110 H0 Z'
const WAVE_MID =
  'M0 58 c180 24 540 -24 720 0 c180 24 540 -24 720 0 c180 24 540 -24 720 0 c180 24 540 -24 720 0 V110 H0 Z'
const WAVE_FRONT =
  'M0 72 c120 -18 360 18 480 0 c120 -18 360 18 480 0 c120 -18 360 18 480 0 c120 -18 360 18 480 0 c120 -18 360 18 480 0 c120 -18 360 18 480 0 V110 H0 Z'

export function ParallaxWaveDivider({
  fill,
  backA = 'rgba(0,150,180,0.24)',
  backB = 'rgba(186,230,253,0.58)',
  backgroundColor,
  className = '',
}: ParallaxWaveDividerProps) {
  const ref = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] })
  const yBack = useTransform(scrollYProgress, [0, 1], [-5, 5])
  const yMid = useTransform(scrollYProgress, [0, 1], [4, -4])

  return (
    <div
      ref={ref}
      aria-hidden="true"
      style={backgroundColor ? { backgroundColor } : undefined}
      className={`pointer-events-none relative -mb-px h-14 overflow-hidden leading-none sm:h-20 lg:h-24 ${className}`}
    >
      <motion.div style={{ y: yBack }} className="absolute inset-0">
        <svg
          viewBox="0 0 2880 110"
          preserveAspectRatio="none"
          className="tb-wave-roll-back block h-full w-[200%] max-w-none"
        >
          <path d={WAVE_BACK} fill={backA} />
        </svg>
      </motion.div>

      <motion.div style={{ y: yMid }} className="absolute inset-0">
        <svg
          viewBox="0 0 2880 110"
          preserveAspectRatio="none"
          className="tb-wave-roll-mid block h-full w-[200%] max-w-none"
        >
          <path d={WAVE_MID} fill={backB} />
        </svg>
      </motion.div>

      <div className="tb-wave-bob absolute inset-x-0 top-0 -bottom-2">
        <svg
          viewBox="0 0 2880 110"
          preserveAspectRatio="none"
          className="tb-wave-roll-front block h-full w-[200%] max-w-none"
        >
          <path d={WAVE_FRONT} fill={fill} />
        </svg>
      </div>
    </div>
  )
}
