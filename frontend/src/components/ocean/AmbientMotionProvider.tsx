import { useMemo, useState, type ReactNode } from 'react'
import { Pause, Play } from 'lucide-react'
import { AmbientMotionContext, useAmbientMotion } from '@/lib/ambient-motion'

export function AmbientMotionProvider({
  children,
  className = '',
}: {
  children: ReactNode
  className?: string
}) {
  const [paused, setPaused] = useState(false)
  const value = useMemo(() => ({ paused, toggle: () => setPaused((prev) => !prev) }), [paused])

  return (
    <AmbientMotionContext.Provider value={value}>
      <div data-ambient={paused ? 'paused' : 'on'} className={className}>
        {children}
      </div>
    </AmbientMotionContext.Provider>
  )
}

export function AmbientMotionToggle({
  tone = 'light',
  className = '',
}: {
  tone?: 'light' | 'dark'
  className?: string
}) {
  const { paused, toggle } = useAmbientMotion()

  return (
    <button
      type="button"
      aria-pressed={paused}
      onClick={toggle}
      className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[12px] font-semibold transition-colors ${
        tone === 'dark'
          ? 'border-white/20 bg-white/5 text-[#CBE1F2] hover:bg-white/10 hover:text-white'
          : 'border-[#D2E6EE] bg-white text-[#4B6584] hover:bg-[#E0F2F7] hover:text-[#0B2545]'
      } ${className}`}
    >
      {paused ? (
        <Play className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
      ) : (
        <Pause className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
      )}
      <span>{paused ? 'Putar animasi latar' : 'Jeda animasi latar'}</span>
    </button>
  )
}
