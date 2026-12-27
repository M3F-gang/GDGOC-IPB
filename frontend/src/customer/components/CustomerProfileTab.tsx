import { useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import {
  Bell,
  Building2,
  Camera,
  CheckCircle2,
  FolderKanban,
  Image,
  Mail,
  MapPin,
  Pencil,
  Phone,
  RotateCcw,
  SlidersHorizontal,
  Target,
  Trash2,
  User,
} from 'lucide-react'
import type { CustomerProfile, CustomerProjectState } from '../types'

const MAX_AVATAR_BYTES = 2 * 1024 * 1024

const COVER_PRESETS = [
  { id: 'sunset', label: 'Sunset Ridge' },
  { id: 'ocean', label: 'Ocean Horizon' },
  { id: 'harbor', label: 'Deep Harbor' },
] as const

type Props = {
  project: CustomerProjectState
  projects?: CustomerProjectState[]
  onSaveProfile: (profile: CustomerProfile) => void
}

type ProfileSectionTab = 'akun' | 'preferensi'

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'P'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[1][0]).toUpperCase()
}

export default function CustomerProfileTab({ project, projects, onSaveProfile }: Props) {
  const [sectionTab, setSectionTab] = useState<ProfileSectionTab>('akun')
  const [editingAccount, setEditingAccount] = useState(false)
  const [coverIdx, setCoverIdx] = useState(0)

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

  const allProjects = projects && projects.length > 0 ? projects : [project]
  const doneCount = allProjects.filter(
    (p) => p.milestones.length > 0 && p.milestones.every((m) => m.status === 'Disetujui'),
  ).length
  const totalRevisionsLeft = Math.max(0, project.revisionQuota - project.revisionsUsed)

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
    setEditingAccount(false)
    setFeedback('Perubahan profil berhasil disimpan.')
  }

  const cover = COVER_PRESETS[coverIdx]
  const metaLine = [companyName.trim(), city.trim()].filter(Boolean).join(' · ')

  return (
    <div className="tbc-pf-wrap">
      <section className="tbc-surface tbc-pf-hero-card">
        <div className={`tbc-pf-cover is-${cover.id}`}>
          <button
            type="button"
            className="tbc-pf-cover-btn"
            onClick={() => setCoverIdx((prev) => (prev + 1) % COVER_PRESETS.length)}
          >
            <Image size={15} aria-hidden="true" />
            Ubah Sampul
          </button>
        </div>

        <div className="tbc-pf-hero-body">
          <div className="tbc-pf-identity">
            <div className="tbc-pf-avatar-wrap">
              <span className="tbc-pf-avatar">
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={`Foto profil ${displayName.trim() || 'pelanggan'}`}
                  />
                ) : (
                  getInitials(displayName || project.profile.displayName)
                )}
              </span>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleAvatarChange}
                hidden
              />
              <button
                type="button"
                className="tbc-pf-cam-btn"
                aria-label={avatarUrl ? 'Ganti foto profil' : 'Unggah foto profil'}
                title={avatarUrl ? 'Ganti foto profil' : 'Unggah foto profil'}
                onClick={() => fileInputRef.current?.click()}
              >
                <Camera size={14} strokeWidth={2.2} aria-hidden="true" />
              </button>
            </div>

            <div className="tbc-pf-name-block">
              <h2>{displayName.trim() || 'Pelanggan Demo'}</h2>
              <div className="tbc-pf-badges">
                <span className="tbc-status tbc-status-info">
                  <User size={12} aria-hidden="true" />
                  Pelanggan
                </span>
                {avatarUrl && (
                  <button
                    type="button"
                    className="tbc-pf-remove-link"
                    onClick={handleRemoveAvatar}
                  >
                    <Trash2 size={12} aria-hidden="true" />
                    Hapus foto
                  </button>
                )}
              </div>
              <p>{metaLine || email.trim() || 'Lengkapi informasi profil Anda'}</p>
            </div>
          </div>

          <div className="tbc-pf-stats" aria-label="Statistik akun">
            <div className="tbc-pf-stat">
              <span className="tbc-pf-stat-icon is-blue" aria-hidden="true">
                <FolderKanban size={18} />
              </span>
              <div>
                <strong>{allProjects.length}</strong>
                <span>Proyek</span>
              </div>
            </div>
            <div className="tbc-pf-stat">
              <span className="tbc-pf-stat-icon is-green" aria-hidden="true">
                <CheckCircle2 size={18} />
              </span>
              <div>
                <strong>{doneCount}</strong>
                <span>Selesai</span>
              </div>
            </div>
            <div className="tbc-pf-stat">
              <span className="tbc-pf-stat-icon is-amber" aria-hidden="true">
                <RotateCcw size={17} />
              </span>
              <div>
                <strong>
                  {totalRevisionsLeft}/{project.revisionQuota}
                </strong>
                <span>Sisa revisi</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="tbc-pf-tabs" role="tablist" aria-label="Bagian profil">
        <button
          type="button"
          role="tab"
          aria-selected={sectionTab === 'akun'}
          className={sectionTab === 'akun' ? 'tbc-pf-tab is-active' : 'tbc-pf-tab'}
          onClick={() => setSectionTab('akun')}
        >
          <User size={16} aria-hidden="true" />
          Akun
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={sectionTab === 'preferensi'}
          className={sectionTab === 'preferensi' ? 'tbc-pf-tab is-active' : 'tbc-pf-tab'}
          onClick={() => setSectionTab('preferensi')}
        >
          <SlidersHorizontal size={16} aria-hidden="true" />
          Preferensi
        </button>
      </div>

      {feedback && (
        <p role="status" className="tbc-notice-ok m-0">
          {feedback}
        </p>
      )}
      {errorMsg && (
        <p role="alert" className="tbc-notice-err m-0">
          {errorMsg}
        </p>
      )}

      {sectionTab === 'akun' ? (
        <div className="tbc-pf-grid">
          <section className="tbc-surface tbc-pf-card">
            <div className="tbc-pf-card-head">
              <h2>Informasi Akun</h2>
              {!editingAccount && (
                <button
                  type="button"
                  className="tbc-pf-edit-btn"
                  onClick={() => {
                    setEditingAccount(true)
                    setFeedback('')
                  }}
                >
                  <Pencil size={13} aria-hidden="true" />
                  Edit
                </button>
              )}
            </div>

            {editingAccount ? (
              <form className="grid gap-3" onSubmit={handleSubmit}>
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
                <div className="flex flex-wrap gap-2 pt-1">
                  <button type="submit" className="tbc-btn tbc-btn-primary tbc-btn-sm">
                    Simpan
                  </button>
                  <button
                    type="button"
                    className="tbc-btn tbc-btn-secondary tbc-btn-sm"
                    onClick={() => {
                      setEditingAccount(false)
                      setErrorMsg('')
                    }}
                  >
                    Batal
                  </button>
                </div>
              </form>
            ) : (
              <dl className="tbc-pf-info-list">
                <div>
                  <dt>
                    <User size={15} aria-hidden="true" />
                    Nama
                  </dt>
                  <dd>{displayName.trim() || '-'}</dd>
                </div>
                <div>
                  <dt>
                    <Building2 size={15} aria-hidden="true" />
                    Organisasi
                  </dt>
                  <dd>{companyName.trim() || '-'}</dd>
                </div>
                <div>
                  <dt>
                    <Mail size={15} aria-hidden="true" />
                    Email
                  </dt>
                  <dd>{email.trim() || '-'}</dd>
                </div>
                <div>
                  <dt>
                    <Phone size={15} aria-hidden="true" />
                    Nomor Telepon
                  </dt>
                  <dd>{phone.trim() || '-'}</dd>
                </div>
              </dl>
            )}
          </section>

          <section className="tbc-surface tbc-pf-card">
            <div className="tbc-pf-card-head">
              <div className="flex items-center gap-2.5">
                <span className="tbc-pf-stat-icon is-blue" aria-hidden="true">
                  <Target size={18} />
                </span>
                <div>
                  <h2>Preferensi Proyek</h2>
                  <p>Ringkasan anggaran & gaya kolaborasi Anda.</p>
                </div>
              </div>
              <button
                type="button"
                className="tbc-pf-edit-btn"
                onClick={() => setSectionTab('preferensi')}
              >
                <Pencil size={13} aria-hidden="true" />
                Edit
              </button>
            </div>

            <div className="tbc-pf-chips">
              <span className="tbc-pf-chip">
                <MapPin size={14} aria-hidden="true" />
                {city.trim() || 'Kota belum diisi'}
              </span>
              <span className="tbc-pf-chip">
                <Bell size={14} aria-hidden="true" />
                {preferredBudget.trim() || 'Anggaran belum diatur'}
              </span>
            </div>

            <p className="tbc-pf-notes">
              {notes.trim() || 'Belum ada catatan kerja sama. Klik Edit untuk menambahkan.'}
            </p>
            <small className="text-[11.5px] text-[#64748b]">
              Foto JPG/PNG/WebP (maks. 2 MB) dan data profil tersimpan lokal di browser.
            </small>
          </section>
        </div>
      ) : (
        <form className="tbc-surface tbc-pf-card" onSubmit={handleSubmit}>
          <div className="tbc-pf-card-head">
            <div>
              <h2>Ubah Preferensi Proyek</h2>
              <p>Membantu saat menyusun brief dan mencari kandidat freelancer.</p>
            </div>
          </div>

          <div className="tbc-profile-fields">
            <label className="tbc-label">
              Kota / domisili
              <input
                className="tbc-input"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Contoh: Bogor"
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

          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <button type="button" className="tbc-btn tbc-btn-secondary tbc-btn-sm" onClick={() => setSectionTab('akun')}>
              Kembali
            </button>
            <button type="submit" className="tbc-btn tbc-btn-primary tbc-btn-sm">
              Simpan Preferensi
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
