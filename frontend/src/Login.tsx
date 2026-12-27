import { useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import gsap from 'gsap'
import { ArrowLeft, LoaderCircle, LogOut } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useAccountAction, useProfile, type Role } from './accounts'
import './Login.css'

export default function Login({ adminOnly = false }: { adminOnly?: boolean }) {
  const { data: profile, isPending } = useProfile()
  const action = useAccountAction()
  const busy = action.isPending
  const [role, setRole] = useState<Role | null>(null)
  const panel = useRef<HTMLDivElement>(null)
  const title = profile ? 'Profil saya' : adminOnly ? 'Masuk Admin' : role === 'Freelancer' ? 'Daftar sebagai freelancer' : role ? 'Daftar sebagai pelanggan' : 'Masuk'

  useLayoutEffect(() => {
    document.title = title + ' | TrustBridge'
    const media = gsap.matchMedia()
    media.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.from(panel.current, { opacity: .5, y: 14, duration: .35, ease: 'power2.out' })
    })
    return () => media.revert()
  }, [title])

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    action.mutate({ type: role && !adminOnly ? 'register' : 'login', data: new FormData(event.currentTarget), role: adminOnly ? 'Admin' : role, destination: adminOnly ? '/admin' : role === 'Freelancer' ? '/freelancer' : role ? '/pelanggan' : '/' })
  }

  function choose(next: Role | null) {
    action.reset()
    setRole(next)
    panel.current?.focus()
  }

  return <div className="auth">
    <header className="auth-header flex items-center justify-between gap-3 self-start pb-2">
      <Link to="/" className="label">TrustBridge</Link>
    </header>
    <main className="mx-auto w-full max-w-lg min-w-0">
      <div className="auth-panel" ref={panel} tabIndex={-1} aria-labelledby="auth-title">
        {profile && <Link to="/" className="inline-flex items-center gap-2"><ArrowLeft size="1em" aria-hidden />Beranda</Link>}
        {role && (
          <div className="role-switch" role="radiogroup" aria-label="Pilih peran akun">
            <span
              className={role === 'Freelancer' ? 'role-switch-thumb is-right' : 'role-switch-thumb'}
              aria-hidden="true"
            />
            <button
              type="button"
              role="radio"
              aria-checked={role === 'Pelanggan biasa'}
              className={role === 'Pelanggan biasa' ? 'role-switch-btn active' : 'role-switch-btn'}
              onClick={() => choose('Pelanggan biasa')}
            >
              Pelanggan
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={role === 'Freelancer'}
              className={role === 'Freelancer' ? 'role-switch-btn active' : 'role-switch-btn'}
              onClick={() => choose('Freelancer')}
            >
              Freelancer
            </button>
          </div>
        )}
        <h1 id="auth-title">{title}</h1>
        {isPending ? <p role="status">Memuat profil…</p> : profile ? <>
          <p>{profile.email}</p><p>{profile.role}</p>
          <Button disabled={busy} onClick={() => action.mutate({ type: 'logout' })}><LogOut aria-hidden />Keluar</Button>
        </> : <>
          <form className="grid gap-4 text-[.92rem] font-bold" key={role ?? 'login'} onSubmit={submit}>
            {role && <label>Nama lengkap<Input name="name" autoComplete="name" maxLength={32} required /></label>}
            <label>Email<Input type="email" name="email" autoComplete="email" required /></label>
            <label>Kata sandi<Input type="password" name="password" minLength={8} placeholder={role ? 'Minimal 8 karakter' : ''}
              autoComplete={role ? 'new-password' : 'current-password'} required /></label>
            <Button type="submit" className="h-auto py-3.5 text-base font-extrabold" disabled={busy}>
              {busy && <LoaderCircle className="motion-safe:animate-spin" aria-hidden />}
              {busy ? 'Memproses…' : role ? 'Daftar' : 'Masuk'}
            </Button>
          </form>
          <p>{role ? 'Sudah punya akun?' : 'Belum punya akun?'}{' '}
              {!adminOnly && <Button variant="link" className="h-auto p-0 text-base font-extrabold text-[var(--blue)]" disabled={busy} onClick={() => choose(role ? null : 'Pelanggan biasa')}>
              {role ? 'Masuk' : 'Daftar'}
              </Button>}
          </p>
        </>}
        {action.error && <p role="alert" className="text-destructive">{action.error.message}</p>}
      </div>
    </main>
  </div>
}
