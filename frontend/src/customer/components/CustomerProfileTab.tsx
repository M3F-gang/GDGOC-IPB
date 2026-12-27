import { useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import type { CustomerProfile, CustomerProjectState } from '../types'

const MAX_AVATAR_BYTES = 2 * 1024 * 1024

type Props = {
  project: CustomerProjectState
  onSaveProfile: (profile: CustomerProfile) => void
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'P'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[1][0]).toUpperCase()
}

export default function CustomerProfileTab({ project, onSaveProfile }: Props) {
  const [displayName, setDisplayName] = useState(project.profile.displayName)
  const [companyName, setCompanyName] = useState(project.profile.companyName)
  const [email, setEmail] = useState(project.profile.email)
  const [phone, setPhone] = useState(project.profile.phone)
  const [city, setCity] = useState(project.profile.city)
  const [preferredBudget, setPreferredBudget] = useState(project.profile.preferredBudget)
  const [notes, setNotes] = useState(project.profile.notes)
  const [avatarUrl, setAvatarUrl] = useState(project.profile.avatarUrl)
  const [errorMsg, setErrorMsg] = useState('')
  const [feedback, setFeedback] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)

  function buildProfile(nextAvatar = avatarUrl): CustomerProfile {
    return {
      displayName: displayName.trim() || 'Pelanggan Demo',
      companyName: companyName.trim(),
      email: email.trim(),
      phone: phone.trim(),
      city: city.trim(),
      preferredBudget: preferredBudget.trim(),
      notes: notes.trim(),
      avatarUrl: nextAvatar,
    }
  }

  function handleAvatarChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Pilih file gambar berformat JPG, PNG, atau WebP.')
      return
    }
    if (file.size > MAX_AVATAR_BYTES) {
      setErrorMsg('Ukuran foto maksimal 2 MB agar tetap ringan di penyimpanan lokal.')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result !== 'string') return
      setErrorMsg('')
      setAvatarUrl(reader.result)
      onSaveProfile(buildProfile(reader.result))
      setFeedback('Foto profil berhasil diperbarui.')
    }
    reader.onerror = () => {
      setErrorMsg('Gagal membaca file gambar. Silakan coba file lain.')
    }
    reader.readAsDataURL(file)
  }

  function handleRemoveAvatar() {
    setAvatarUrl('')
    setErrorMsg('')
    onSaveProfile(buildProfile(''))
    setFeedback('Foto profil dihapus. Kembali menampilkan inisial.')
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!displayName.trim()) {
      setErrorMsg('Nama tampilan tidak boleh kosong.')
      return
    }
    if (email.trim() && !email.includes('@')) {
      setErrorMsg('Format email belum valid.')
      return
    }
    setErrorMsg('')
    onSaveProfile(buildProfile())
    setFeedback('Perubahan profil berhasil disimpan.')
  }

  const subtitle = [companyName.trim(), city.trim()].filter(Boolean).join(' · ')

  return (
    <form className="tbc-ledger tbc-profile-sheet" onSubmit={handleSubmit}>
      <div className="tbc-profile-header">
        <div className="tbc-profile-main">
          <span className="tbc-avatar-lg">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={`Foto profil ${displayName.trim() || 'pelanggan'}`}
                className="tbc-avatar-img"
              />
            ) : (
              getInitials(displayName || project.profile.displayName)
            )}
          </span>
          <div className="tbc-profile-copy">
            <strong>{displayName.trim() || 'Pelanggan Demo'}</strong>
            <span>{subtitle || email.trim() || 'Lengkapi data profil Anda di bawah'}</span>
            {subtitle && email.trim() && <span>{email.trim()}</span>}
          </div>
        </div>

        <div className="tbc-profile-photo-ctl">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handleAvatarChange}
            hidden
          />
          <button
            type="button"
            className="tbc-btn tbc-btn-secondary"
            onClick={() => fileInputRef.current?.click()}
          >
            {avatarUrl ? 'Ganti foto' : 'Unggah foto'}
          </button>
          {avatarUrl && (
            <button
              type="button"
              className="tbc-btn tbc-btn-danger"
              onClick={handleRemoveAvatar}
            >
              Hapus
            </button>
          )}
        </div>
      </div>

      {(feedback || errorMsg) && (
        <div className="tbc-profile-alerts">
          {feedback && <p role="status" className="tbc-notice-ok">{feedback}</p>}
          {errorMsg && <p role="alert" className="tbc-notice-err">{errorMsg}</p>}
        </div>
      )}

      <div className="tbc-profile-section">
        <div className="tbc-profile-section-head">
          <h2>Identitas & kontak</h2>
          <p>Digunakan pada kesepakatan dan pratinjau dokumen proyek.</p>
        </div>
        <div className="tbc-profile-fields">
          <label className="tbc-label">
            Nama tampilan
            <input
              className="tbc-input"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Nama Anda"
            />
          </label>
          <label className="tbc-label">
            Usaha / organisasi
            <input
              className="tbc-input"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="Contoh: Studio Kopi Maju"
            />
          </label>
          <label className="tbc-label">
            Email kontak
            <input
              className="tbc-input"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="email@domain.com"
            />
          </label>
          <label className="tbc-label">
            Nomor telepon / WhatsApp
            <input
              className="tbc-input"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Opsional"
            />
          </label>
        </div>
      </div>

      <div className="tbc-profile-section">
        <div className="tbc-profile-section-head">
          <h2>Preferensi proyek</h2>
          <p>Membantu saat menyusun brief dan mencari kandidat freelancer.</p>
        </div>
        <div className="tbc-profile-fields">
          <label className="tbc-label">
            Kota / domisili
            <input
              className="tbc-input"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="Contoh: Malang"
            />
          </label>
          <label className="tbc-label">
            Kisaran anggaran umum
            <input
              className="tbc-input"
              value={preferredBudget}
              onChange={(e) => setPreferredBudget(e.target.value)}
              placeholder="Contoh: Rp1.500.000 - Rp3.000.000"
            />
          </label>
          <label className="tbc-label tbc-field-full">
            Catatan kerja sama
            <textarea
              className="tbc-textarea"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Contoh: Komunikasi lewat chat aplikasi dan laporan progres per milestone."
            />
          </label>
        </div>
      </div>

      <div className="tbc-profile-footer">
        <span className="tbc-profile-hint">Format foto JPG, PNG, WebP (maks. 2 MB). Tersimpan lokal di browser.</span>
        <button type="submit" className="tbc-btn tbc-btn-primary">
          Simpan profil
        </button>
      </div>
    </form>
  )
}
