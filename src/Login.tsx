import { useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import gsap from 'gsap'
import { authenticate, currentProfile, logout, type Role } from './accounts'
import './Login.css'

export default function Login() {
  const profile = currentProfile()
  const [role, setRole] = useState<Role | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const panel = useRef<HTMLDivElement>(null)
  const title = profile ? 'Profil saya' : role ? 'Daftar Akun' : 'Masuk'

  useLayoutEffect(() => {
    document.title = title + ' | TrustBridge'
    const media = gsap.matchMedia()
    media.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.from(panel.current, { opacity: .5, y: 14, duration: .35, ease: 'power2.out' })
    })
    return () => media.revert()
  }, [title])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const message = await authenticate(new FormData(event.currentTarget), role)
      if (message) setError(message)
    } catch {
      setError('Akun demo memerlukan HTTPS atau localhost dan izin penyimpanan browser.')
    } finally {
      setBusy(false)
    }
  }

  function choose(next: Role | null) {
    setError('')
    setRole(next)
    panel.current?.focus()
  }

  return <div className="auth">
    <header className="auth-header">
      <a href="/" className="label">TrustBridge</a>
    </header>
    <main>
      <div className="auth-panel" ref={panel} tabIndex={-1} aria-labelledby="auth-title">
        {profile && <a href="/">← Beranda</a>}
        <h1 id="auth-title">{title}</h1>
        {profile ? <>
          <p>{profile.email}</p><p>{profile.role}</p>
          {profile.role === 'Freelancer' && <a href="/freelancer" style={{ display: 'inline-block', marginTop: '.75rem', fontWeight: 600 }}>Buka Dashboard Freelancer →</a>}
          <button onClick={logout}>Keluar</button>
        </> : <>
          {role && <div className="role-tabs" role="tablist" aria-label="Pilih peran akun">
            <button type="button" role="tab" aria-selected={role === 'Pelanggan biasa'}
              className={role === 'Pelanggan biasa' ? 'active' : ''} disabled={busy}
              onClick={() => choose('Pelanggan biasa')}>
              Pelanggan
            </button>
            <button type="button" role="tab" aria-selected={role === 'Freelancer'}
              className={role === 'Freelancer' ? 'active' : ''} disabled={busy}
              onClick={() => choose('Freelancer')}>
              Freelancer
            </button>
          </div>}
          <form key={role ? `register-${role}` : 'login'} onSubmit={submit}>
            {role && <label>Nama lengkap<input name="name" autoComplete="name" maxLength={32} required /></label>}
            <label>Email<input type="email" name="email" autoComplete="email" required /></label>
            <label>Kata sandi<input type="password" name="password" minLength={8} placeholder={role ? 'Minimal 8 karakter' : ''}
              autoComplete={role ? 'new-password' : 'current-password'} required /></label>
            {error && <p role="alert">{error}</p>}
            <button disabled={busy}>{busy ? 'Memproses…' : role ? 'Daftar' : 'Masuk'}</button>
          </form>
          <p>{role ? 'Sudah punya akun?' : 'Belum punya akun?'}{' '}
            <button className="switch" disabled={busy} onClick={() => choose(role ? null : 'Pelanggan biasa')}>
              {role ? 'Masuk' : 'Daftar'}
            </button>
          </p>
          <small>Akun demo hanya tersimpan di browser ini. Gunakan kata sandi khusus demo.</small>
        </>}
      </div>
    </main>
  </div>
}
