import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { gsap } from 'gsap'
import { TrustBridgeLogo } from './components/brand/TrustBridgeLogo'
import AuthArtwork from './AuthArtwork'
import './Login.css'

export default function AuthShell({ title, subtitle, children, admin = false }: {
  title: string
  subtitle?: string
  children: ReactNode
  admin?: boolean
}) {
  const panel = useRef<HTMLElement>(null)
  const previous = useRef(title)
  useLayoutEffect(() => {
    document.title = title + ' | TrustBridge'
    if (previous.current !== title) panel.current?.focus()
    previous.current = title
    const media = gsap.matchMedia()
    media.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.from(panel.current, { opacity: .5, y: 12, duration: .32, ease: 'power2.out', clearProps: 'opacity,transform' })
    })
    return () => media.revert()
  }, [title])

  return <div className={admin ? 'auth' : 'entry'}>
    <header className={admin ? 'auth-header' : 'entry-header'}>
      <Link to="/" aria-label="TrustBridge, beranda" className={admin ? 'label' : 'entry-brand'}>
        {admin ? 'TrustBridge' : <TrustBridgeLogo size={34} />}
      </Link>
    </header>
    <main className={admin ? 'auth-panel' : 'entry-panel'} ref={panel} tabIndex={-1} aria-labelledby="auth-title">
      <h1 id="auth-title">{title}</h1>
      {subtitle && <p className="entry-subtitle">{subtitle}</p>}
      {children}
    </main>
    {!admin && <AuthArtwork />}
  </div>
}
