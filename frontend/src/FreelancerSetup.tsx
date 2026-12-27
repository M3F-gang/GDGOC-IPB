import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useAccountAction, useProfile } from './accounts'
import AuthShell from './AuthShell'

export default function FreelancerSetup() {
  const { data: profile } = useProfile()
  const action = useAccountAction()
  const saved = profile?.freelancer
  const [description, setDescription] = useState(saved?.description ?? '')
  const [rate, setRate] = useState(saved?.rate.toLocaleString('id-ID') ?? '')
  const busy = action.isPending

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    action.mutate({
      type: 'freelancer/profile',
      data: {
        display_name: String(data.get('display_name') ?? profile?.name ?? '').trim(),
        skills: String(data.get('skills')).trim(),
        rate: Number(rate.replaceAll('.', '')),
        description: description.trim(),
        portfolio_url: String(data.get('portfolio_url')).trim(),
      },
    })
  }

  return <AuthShell title={saved ? 'Edit profil freelancer' : 'Lengkapi profil freelancer'}
    subtitle={saved ? 'Perbarui informasi jasa dan tarif Anda.' : 'Langkah 2 dari 2 · Lengkapi semua kolom untuk membuka dashboard.'}>
    <form className="entry-form entry-setup" onSubmit={submit}>
      {saved && <label>Nama tampilan
        <Input name="display_name" required maxLength={32} defaultValue={saved.display_name} />
      </label>}
      <label>Keahlian utama
        <Input name="skills" required maxLength={160} placeholder="Contoh: UI/UX, React, WordPress" defaultValue={saved?.skills} />
      </label>
      <label>Tarif dasar per fitur
        <span className="entry-rate"><span>Rp</span>
          <Input name="rate" inputMode="numeric" required placeholder="500.000" value={rate}
            onChange={event => {
              const digits = event.target.value.replace(/\D/g, '').replace(/^0+(?=\d)/, '')
              const invalid = digits && (Number(digits) < 1 || Number(digits) > 4294967295)
              event.target.setCustomValidity(invalid ? 'Masukkan tarif antara Rp1 dan Rp4.294.967.295.' : '')
              setRate(digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.'))
            }} />
        </span>
      </label>
      <label>Deskripsi jasa
        <textarea name="description" required minLength={20} maxLength={1000} rows={3} value={description}
          onChange={event => setDescription(event.target.value)}
          placeholder="Jelaskan layanan dan hasil yang akan diterima pelanggan." />
        <span className="entry-hint">Minimal 20 karakter <span>{description.trim().length}/1.000</span></span>
      </label>
      <label>Tautan portofolio
        <Input type="url" name="portfolio_url" maxLength={2048} required defaultValue={saved?.portfolio_url} placeholder="https://github.com/namaanda" />
      </label>
      {action.error && <p role="alert">{action.error.message}</p>}
      <Button type="submit" className="entry-submit" disabled={busy}>
        {busy ? 'Memproses…' : saved ? 'Simpan perubahan' : 'Aktifkan profil freelancer'}
      </Button>
    </form>
    <div className="entry-switch">
      {saved ? <Link className="entry-link" to="/freelancer">Batal</Link> :
        <button disabled={busy} className="entry-link" onClick={() => action.mutate({ type: 'logout' })}>Keluar dan lengkapi nanti</button>}
    </div>
  </AuthShell>
}
