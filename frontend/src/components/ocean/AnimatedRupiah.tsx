import { useEffect } from 'react'
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'framer-motion'
import { formatRupiah } from '@/lib/admin-format'
import { OCEAN_EASE } from '@/lib/ocean-motion'

export function AnimatedRupiah({ value, className = '' }: { value: number; className?: string }) {
  const reduce = useReducedMotion()
  const motionValue = useMotionValue(value)
  const text = useTransform(motionValue, (latest) => formatRupiah(Math.round(latest)))

  useEffect(() => {
    const controls = animate(motionValue, value, {
      duration: reduce ? 0 : 0.7,
      ease: OCEAN_EASE,
    })
    return () => controls.stop()
  }, [value, reduce, motionValue])

  return <motion.span className={`tb-mono ${className}`}>{text}</motion.span>
}
