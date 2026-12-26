import { useState, type FormEvent } from 'react'
import { formatRupiah } from '../data'
import type { CustomerProfile, CustomerProjectState } from '../types'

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
  const [errorMsg, setErrorMsg] = useState('')
  const [feedback, setFeedback] = useState('')

  const totalApproved = project.baseValue + project.approvedAddonValue
  const remainingRevisions = Math.max(0, project.revisionQuota - project.revisionsUsed)
  const invitedCount = project.candidates.filter((c) => c.invited).length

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
    onSaveProfile({
      displayName: displayName.trim(),
      companyName: companyName.trim(),
      email: email.trim(),
      phone: phone.trim(),
      city: city.trim(),
      preferredBudget: preferredBudget.trim(),
      notes: notes.trim(),
    })
    setFeedback('Profil pelanggan berhasil diperbarui di penyimpanan lokal.')
  }

  return (
    <div className="tbc-split">
      <section className="tbc-surface" aria-labelledby="profile-form-heading">
        <div className="tbc-surface-head">
          <div>
            <h2 id="profile-form-heading">Informasi profil pelanggan</h2>
            <p>Data ini disimpan lokal di browser untuk kebutuhan simulasi.</p>
          </div>
        </div>

        <form className="tbc-surface-pad grid gap-4" onSubmit={handleSubmit}>
          {feedback && <p role="status" className="tbc-notice-ok">{feedback}</p>}
          {errorMsg && <p role="alert" className="tbc-notice-err">{errorMsg}</p>}

          <div className="tbc-split-even">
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
          </div>

          <div className="tbc-split-even">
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

          <div className="tbc-split-even">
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
          </div>

          <label className="tbc-label">
            Catatan preferensi kerja sama
            <textarea
              className="tbc-textarea"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Contoh: Preferensi komunikasi melalui chat aplikasi dan update per milestone."
            />
          </label>

          <div>
            <button type="submit" className="tbc-btn tbc-btn-primary">
              Simpan profil
            </button>
          </div>
        </form>
      </section>

      <aside className="tbc-ledger" aria-labelledby="profile-summary-heading">
        <div className="tbc-surface-head">
          <div>
            <h2 id="profile-summary-heading">Ringkasan akun</h2>
            <p>Terhubung dengan proyek aktif saat ini.</p>
          </div>
          <span className="tbc-status tbc-status-info">Data lokal</span>
        </div>

        <div className="tbc-preview-body">
          <div className="tbc-profile-identity">
            <span className="tbc-avatar" aria-hidden="true">
              {getInitials(displayName || project.profile.displayName)}
            </span>
            <div className="tbc-profile-copy">
              <strong>{displayName.trim() || 'Pelanggan Demo'}</strong>
              <span>
                {[companyName.trim(), city.trim()].filter(Boolean).join(' · ') || 'Profil belum dilengkapi'}
              </span>
              {email.trim() && <span>{email.trim()}</span>}
            </div>
          </div>

          <div className="tbc-preview-2col">
            <div className="tbc-preview-cell">
              <span className="tbc-preview-kicker">Proyek aktif</span>
              <strong className="text-[15px] text-[#0f172a]">{formatRupiah(totalApproved)}</strong>
            </div>
            <div className="tbc-preview-cell">
              <span className="tbc-preview-kicker">Sisa revisi</span>
              <strong className="text-[15px] text-[#0f172a]">{remainingRevisions}/{project.revisionQuota}</strong>
            </div>
          </div>

          <div className="tbc-preview-block">
            <span className="tbc-preview-kicker">Kandidat diundang</span>
            <strong className="text-[14px] text-[#0f172a]">{invitedCount} freelancer</strong>
          </div>

          <div className="tbc-preview-block">
            <span className="tbc-preview-kicker">Preferensi anggaran</span>
            <span className="font-semibold text-[#0f172a]">
              {preferredBudget.trim() || 'Belum ditentukan'}
            </span>
          </div>

          <div className="tbc-preview-block">
            <span className="tbc-preview-kicker">Catatan</span>
            <p className="m-0 text-[#334155]">
              {notes.trim() || 'Belum ada catatan preferensi.'}
            </p>
          </div>
        </div>
      </aside>
    </div>
  )
}
