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
    action.mutate({ type: 'login/google', credential, remember: !register && remember, role: screen === 'freelancer' ? 'Freelancer' : 'Pelanggan biasa' }, {
      onError(error) {
        if ('code' in error && error.code === 'password_required') {
          action.reset()
          setLinkToken(credential)
          setScreen('link')
        }
      },
    })
  }

  return <AuthShell title={title} subtitle={subtitle} admin={adminOnly}>
    {isPending ? <p role="status">Memuat profil…</p> : profile ? <div className="entry-profile">
      <p>{profile.name} · {profile.role}</p>
      <p>{profile.email}</p>
      <Link className="entry-link" to={accountHome(profile)}>Buka ruang kerja</Link>
      <Button disabled={busy} onClick={() => action.mutate({ type: 'logout' })}><LogOut aria-hidden />Keluar</Button>
      <Button
        variant="destructive"
        disabled={busy}
        onClick={() => {
          if (window.confirm('Yakin ingin menghapus akun ini secara permanen? Semua data terkait akan dihapus.')) {
            action.mutate({ type: 'deleteAccount' })
          }
        }}
      >
        Hapus Akun
      </Button>
    </div> : <>
      {screen === 'help' ? <p className="entry-help">
        Untuk akun dengan kata sandi, periksa pengelola kata sandi di browser Anda. Pengaturan ulang lewat email belum tersedia.
      </p> : <form className="entry-form" key={screen} onSubmit={submit}>
        {register && <label>Nama lengkap<Input name="name" placeholder="Nama lengkap Anda" autoComplete="name" maxLength={32} required /></label>}
        {!linking && <label>Email<Input type="email" name="email" autoComplete="email" placeholder="nama@email.com" required /></label>}
        <PasswordField register={register} linking={linking} />
        {screen === 'login' && !adminOnly && <div className="entry-options">
          <label><input type="checkbox" checked={remember} onChange={e => setRemember(e.target.checked)} />Ingat saya selama 30 hari</label>
          <button type="button" className="entry-link" disabled={busy} onClick={() => choose('help')}>Lupa kata sandi?</button>
        </div>}
        <Button type="submit" className="entry-submit" disabled={busy}>
          {busy && <LoaderCircle className="motion-safe:animate-spin" aria-hidden />}
          {busy ? 'Memproses…' : linking ? 'Hubungkan dan masuk' : screen === 'freelancer' ? 'Daftar dan lanjutkan' : register ? 'Daftar' : 'Masuk'}
        </Button>
      </form>}
      {!adminOnly && !linking && <CustomerGoogleLogin busy={busy} onLogin={loginGoogle} />}
      {!adminOnly && <div className="entry-switch">
        {screen === 'help' || linking ? <button className="entry-link" disabled={busy} onClick={() => choose('login')}>
          {linking ? 'Batal' : 'Kembali ke halaman masuk'}
        </button> : <>
          <p>{register ? 'Sudah punya akun?' : 'Belum punya akun?'}{' '}
            <button className="entry-link" disabled={busy} onClick={() => choose(register ? 'login' : 'customer')}>
              {register ? 'Masuk' : 'Daftar'}
            </button>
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
