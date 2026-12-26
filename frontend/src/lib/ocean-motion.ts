import type { Variants } from 'framer-motion'

export const OCEAN_EASE = [0.22, 1, 0.36, 1] as const

export const staggerContainer: Variants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.09, delayChildren: 0.05 } },
}

export const fadeUp: Variants = {
  hidden: { opacity: 0, y: 18 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.65, ease: OCEAN_EASE } },
}

export const viewportOnce = { once: true, margin: '-80px' } as const
