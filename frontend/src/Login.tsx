import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Eye, EyeOff, LoaderCircle, LogOut } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { accountHome, useAccountAction, useProfile } from './accounts'
import CustomerGoogleLogin from './CustomerGoogleLogin'
import AuthShell from './AuthShell'

type Screen = 'login' | 'customer' | 'freelancer' | 'help' | 'link'

const screens = {
  login: ['Selamat datang kembali', 'Masuk ke akun TrustBridge Anda.'],
  customer: ['Daftar sebagai pelanggan', 'Buat akun untuk memulai proyek bersama freelancer.'],
  freelancer: ['Daftar sebagai freelancer', 'Langkah 1 dari 2 · Buat akun, lalu lengkapi profil jasa Anda.'],
  help: ['Lupa kata sandi?', 'Jika akun pelanggan Anda sudah terhubung ke Google, gunakan Google untuk masuk.'],
  link: ['Hubungkan akun Google', 'Email ini sudah terdaftar. Masukkan kata sandi TrustBridge sekali untuk menghubungkan kedua akun.'],
}

function PasswordField({ register, linking }: { register: boolean; linking: boolean }) {
  const [visible, setVisible] = useState(false)
  return <div>
    <label htmlFor="entry-password">{linking ? 'Kata sandi TrustBridge' : 'Kata sandi'}</label>
    <div className="entry-password">
      <Input id="entry-password" name="password" type={visible ? 'text' : 'password'} minLength={8}
        autoComplete={register ? 'new-password' : 'current-password'} required
        placeholder={register ? 'Minimal 8 karakter' : 'Masukkan kata sandi'} />
      <button type="button" onClick={() => setVisible(!visible)} aria-label={visible ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}>
        {visible ? <EyeOff size={19} /> : <Eye size={19} />}
      </button>
    </div>
  </div>
}

export default function Login({ adminOnly = false }: { adminOnly?: boolean }) {
  const { data: profile, isPending } = useProfile()
  const action = useAccountAction()
  const busy = action.isPending
  const [screen, setScreen] = useState<Screen>('login')
  const [remember, setRemember] = useState(false)
  const [linkToken, setLinkToken] = useState('')
  const register = screen === 'customer' || screen === 'freelancer'
  const linking = screen === 'link'
  const role = adminOnly ? 'Admin' : screen === 'freelancer' ? 'Freelancer' : screen === 'customer' ? 'Pelanggan biasa' : null
  const title = profile ? 'Profil saya' : adminOnly ? 'Masuk Admin' : screens[screen][0]
  const subtitle = !adminOnly && !profile ? screens[screen][1] : undefined

  function choose(next: Screen) {
    action.reset()
    if (next === 'customer' || next === 'freelancer') setRemember(false)
    setLinkToken('')
    setScreen(next)
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    if (linking) {
      action.mutate({ type: 'login/google', credential: linkToken, password: String(data.get('password')), remember })
      return
    }
    action.mutate({ type: register ? 'register' : 'login', data, role, remember: !register && remember })
  }

  function loginGoogle(credential: string) {
    action.mutate({ type: 'login/google', credential, remember: !register && remember }, {
      onError(error) {
        if ('code' in error && error.code === 'password_required') {
          action.reset()
          setLinkToken(credential)
          setScreen('link')
        }
      },
    })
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
          <button className="entry-alternative" disabled={busy} onClick={() => choose(screen === 'freelancer' ? 'customer' : 'freelancer')}>
            Atau <span>daftar sebagai {screen === 'freelancer' ? 'pelanggan' : 'freelancer'}?</span>
          </button>
        </>}
      </div>}
    </>}
    {action.error && <p role="alert">{action.error.message}</p>}
  </AuthShell>
}
