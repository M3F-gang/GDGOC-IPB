interface OceanCausticsLayerProps {
  tone?: 'light' | 'dark'
  className?: string
}

export function OceanCausticsLayer({ tone = 'light', className = '' }: OceanCausticsLayerProps) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}
    >
      <div className={`tb-caustics ${tone === 'dark' ? 'tb-caustics-dark' : 'tb-caustics-light'}`} />
      <div className="tb-grain absolute inset-0 opacity-[0.025]" />
    </div>
  )
}
