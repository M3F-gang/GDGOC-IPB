import type { CSSProperties } from 'react'
import { OceanBackdropImage } from '@/components/ocean/OceanBackdropImage'
import { OceanCausticsLayer } from '@/components/ocean/OceanCausticsLayer'

type BackdropVariant = 'surface' | 'deep' | 'abyss'

interface OceanBackdropProps {
  variant?: BackdropVariant
  imageSrc?: string
  imageClassName?: string
  imageMask?: string
  priority?: boolean
  className?: string
}

const BACKGROUNDS: Record<BackdropVariant, CSSProperties> = {
  surface: {
    backgroundImage: [
      'radial-gradient(60% 50% at 82% 8%, rgba(0,150,180,0.16), transparent 70%)',
      'radial-gradient(45% 40% at 8% 70%, rgba(224,242,247,0.9), transparent 70%)',
      'linear-gradient(180deg, #F8FCFE 0%, #EAF5F9 52%, #F0F7FA 100%)',
    ].join(', '),
  },
  deep: {
    backgroundImage: [
      'radial-gradient(55% 45% at 80% 12%, rgba(0,150,180,0.2), transparent 70%)',
      'linear-gradient(180deg, #071E3D 0%, #0D2C54 100%)',
    ].join(', '),
  },
  abyss: {
    backgroundImage: [
      'radial-gradient(60% 50% at 50% 105%, rgba(0,150,180,0.22), transparent 70%)',
      'radial-gradient(40% 35% at 14% 8%, rgba(29,78,137,0.4), transparent 70%)',
      'linear-gradient(180deg, #04122A 0%, #071E3D 55%, #0A2447 100%)',
    ].join(', '),
  },
}

export function OceanBackdrop({
  variant = 'surface',
  imageSrc,
  imageClassName = '',
  imageMask,
  priority = false,
  className = '',
}: OceanBackdropProps) {
  return (
    <div
      aria-hidden="true"
      style={BACKGROUNDS[variant]}
      className={`pointer-events-none absolute inset-0 -z-10 overflow-hidden ${className}`}
    >
      {imageSrc && (
        <OceanBackdropImage
          src={imageSrc}
          priority={priority}
          maskImage={imageMask}
          className={imageClassName}
        />
      )}
      <OceanCausticsLayer tone={variant === 'surface' ? 'light' : 'dark'} />
    </div>
  )
}
