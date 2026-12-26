interface TrustBridgeLogoProps {
  tone?: 'dark' | 'light'
  showWordmark?: boolean
  size?: number
  className?: string
}

export function TrustBridgeLogo({
  tone = 'dark',
  showWordmark = true,
  size = 36,
  className = '',
}: TrustBridgeLogoProps) {
  const isLight = tone === 'light'

  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <span
        style={{ width: size, height: size }}
        className={`grid shrink-0 place-items-center rounded-xl ${
          isLight
            ? 'bg-white/10 text-[#7DD3E8] ring-1 ring-white/20'
            : 'bg-[#071E3D] text-[#4FD1E5]'
        }`}
      >
        <svg
          viewBox="0 0 40 40"
          aria-hidden="true"
          className="size-[64%]"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M4 25 Q11.5 8 19 25" />
          <path d="M19 25 Q26.5 8 34 25" />
          <path d="M2 25 H38" />
          <path d="M2 32 q4.5 -3.5 9 0 t9 0 t9 0 t9 0" />
        </svg>
      </span>
      {showWordmark && (
        <span
          className={`text-[17px] font-extrabold tracking-[-0.03em] ${
            isLight ? 'text-white' : 'text-[#071E3D]'
          }`}
        >
          trust
          <span className={isLight ? 'text-[#7DD3E8]' : 'text-[#006B82]'}>bridge</span>
        </span>
      )}
    </span>
  )
}
