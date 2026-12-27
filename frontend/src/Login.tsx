import { useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import gsap from 'gsap'
import { ArrowLeft, LoaderCircle, LogOut } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useAccountAction, useProfile, type Role } from './accounts'
import CustomerGoogleLogin from './CustomerGoogleLogin'
import './Login.css'

export default function Login({ adminOnly = false }: { adminOnly?: boolean }) {
  const { data: profile, isPending } = useProfile()
  const action = useAccountAction()
  const busy = action.isPending
  const [role, setRole] = useState<Role | null>(null)
  const [linkToken, setLinkToken] = useState('')
  const panel = useRef<HTMLDivElement>(null)
  const title = profile ? 'Profil saya' : adminOnly ? 'Masuk Admin' : linkToken ? 'Hubungkan akun Google' : role === 'Freelancer' ? 'Daftar sebagai freelancer' : role ? 'Daftar sebagai pelanggan' : 'Masuk'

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
    if (linkToken) {
      const password = String(new FormData(event.currentTarget).get('password'))
      action.mutate({ type: 'login/google', credential: linkToken, password })
      return
    }
    action.mutate({ type: role && !adminOnly ? 'register' : 'login', data: new FormData(event.currentTarget), role: adminOnly ? 'Admin' : role, destination: adminOnly ? '/admin' : role === 'Freelancer' ? '/freelancer' : role ? '/pelanggan' : '/' })
  }

  function choose(next: Role | null) {
    action.reset()
    setLinkToken('')
    setRole(next)
    panel.current?.focus()
  }

  function loginGoogle(credential: string) {
    action.mutate({ type: 'login/google', credential }, {
      onError(error) {
        if ('code' in error && error.code === 'password_required') {
          action.reset()
          setLinkToken(credential)
          panel.current?.focus()
        }
      },
    })
  }

  return <div className="auth">
    <header className="auth-header flex items-center justify-between gap-3 self-start pb-4">
      <Link to="/" className="label">TrustBridge</Link>
      {!adminOnly && !profile && !isPending && !linkToken && <Button disabled={busy} className="h-auto font-extrabold"
        onClick={() => choose(role === 'Freelancer' ? 'Pelanggan biasa' : 'Freelancer')}>
        {role === 'Freelancer' ? 'Daftar sebagai pelanggan' : 'Daftar sebagai freelancer'}
      </Button>}
    </header>
    <main className="mx-auto w-full max-w-lg min-w-0">
      <div className="auth-panel" ref={panel} tabIndex={-1} aria-labelledby="auth-title">
        {profile && <Link to="/" className="inline-flex items-center gap-2"><ArrowLeft size="1em" aria-hidden />Beranda</Link>}
        <h1 id="auth-title">{title}</h1>
        {isPending ? <p role="status">Memuat profil…</p> : profile ? <>
          <p>{profile.email}</p><p>{profile.role}</p>
          <Button disabled={busy} onClick={() => action.mutate({ type: 'logout' })}><LogOut aria-hidden />Keluar</Button>
        </> : linkToken ? <>
          <p>Email Google ini sudah terdaftar. Masukkan kata sandi TrustBridge sekali untuk menghubungkan kedua akun.</p>
          <form className="grid gap-4 text-[.92rem] font-bold" onSubmit={submit}>
            <label>Kata sandi TrustBridge<Input name="password" type="password" autoComplete="current-password" minLength={8} required /></label>
            <Button type="submit" className="h-auto py-3.5 text-base font-extrabold" disabled={busy}>
              {busy ? 'Menghubungkan…' : 'Hubungkan dan masuk'}
            </Button>
            <Button type="button" variant="link" disabled={busy} onClick={() => choose(null)}>Batal</Button>
          </form>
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
          {!adminOnly && role !== 'Freelancer' && <CustomerGoogleLogin busy={busy} onLogin={loginGoogle} />}
          {!adminOnly && <p>{role ? 'Sudah punya akun?' : 'Belum punya akun?'}{' '}
              <Button variant="link" className="h-auto p-0 text-base font-extrabold text-[var(--blue)]" disabled={busy} onClick={() => choose(role ? null : 'Pelanggan biasa')}>
              {role ? 'Masuk' : 'Daftar'}
              </Button>
          </p>}
        </>}
        {action.error && <p role="alert" className="text-destructive">{action.error.message}</p>}
      </div>
    </main>
  </div>
}
