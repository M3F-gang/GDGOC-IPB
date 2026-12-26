import { useState } from 'react'

interface OceanBackdropImageProps {
  src: string
  className?: string
  priority?: boolean
  maskImage?: string
}

export function OceanBackdropImage({
  src,
  className = '',
  priority = false,
  maskImage,
}: OceanBackdropImageProps) {
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading')

  if (status === 'failed') return null

  return (
    <img
      src={src}
      alt=""
      aria-hidden="true"
      width={1600}
      height={900}
      decoding="async"
      loading={priority ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : 'auto'}
      onLoad={() => setStatus('ready')}
      onError={() => setStatus('failed')}
      style={maskImage ? { maskImage, WebkitMaskImage: maskImage } : undefined}
      className={`pointer-events-none absolute object-cover transition-opacity duration-1000 ${
        status === 'ready' ? 'opacity-100' : 'opacity-0'
      } ${className}`}
    />
  )
}
