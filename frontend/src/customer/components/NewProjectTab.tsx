import { useState, type FormEvent } from 'react'
import { detectAmbiguousPhrases, formatRupiah } from '../data'

type Props = {
  onCreateDraftProject: (payload: {
    title: string
    budget: number
    deadline: string
    revisionQuota: number
  }) => void
}

export default function NewProjectTab({ onCreateDraftProject }: Props) {
  const [title, setTitle] = useState('')
  const [brief, setBrief] = useState('')
  const [budget, setBudget] = useState('2000000')
  const [deadline, setDeadline] = useState('20 Januari 2027')
  const [revisionQuota, setRevisionQuota] = useState('2')
  const [errorMsg, setErrorMsg] = useState('')
  const [feedback, setFeedback] = useState('')

  const ambiguous = detectAmbiguousPhrases(brief)
  const numericBudget = Number(budget.replace(/\D/g, '')) || 0
  const parsedRevision = Math.max(1, Number(revisionQuota) || 2)

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!title.trim() || !brief.trim()) {
      setErrorMsg('Lengkapi judul proyek dan deskripsi kebutuhan terlebih dahulu.')
      return
    }
    if (numericBudget <= 0) {
      setErrorMsg('Masukkan estimasi anggaran lebih dari 0.')
      return
    }
    setErrorMsg('')
    onCreateDraftProject({
      title: title.trim(),
      budget: numericBudget,
      deadline: deadline.trim() || 'Menyesuaikan',
      revisionQuota: parsedRevision,
    })
    setFeedback(
      `Draf proyek "${title.trim()}" (${formatRupiah(numericBudget)}) disimpan ke riwayat untuk ditinjau freelancer.`,
    )
    setTitle('')
    setBrief('')
  }

  return (
    <div className="tbc-split">
      <section className="tbc-surface" aria-labelledby="new-proj-heading">
        <div className="tbc-surface-head">
          <div>
            <h2 id="new-proj-heading">Susun draf proyek baru</h2>
            <p>Tuliskan kebutuhan, anggaran, tenggat, dan jatah revisi sebelum deal.</p>
          </div>
        </div>

        <form className="tbc-surface-pad grid gap-4" onSubmit={handleSubmit}>
          {feedback && <p role="status" className="tbc-notice-ok">{feedback}</p>}
          {errorMsg && <p role="alert" className="tbc-notice-err">{errorMsg}</p>}

          <label className="tbc-label">
            Judul proyek
            <input
              className="tbc-input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Website Katalog Toko Roti 5 Halaman"
            />
          </label>

          <label className="tbc-label">
            Kebutuhan dan hasil yang diharapkan
            <textarea
              className="tbc-textarea min-h-[108px]"
              value={brief}
              onChange={(e) => setBrief(e.target.value)}
              placeholder="Sebutkan jumlah halaman, fitur utama, dan hal yang tidak termasuk."
            />
          </label>

          {ambiguous.length > 0 && (
            <p className="tbc-notice-warn">
              Kata ambigu terdeteksi: {ambiguous.join(', ')}. Perjelas bagian ini untuk mencegah biaya tambahan tak terduga.
            </p>
          )}

          <div className="tbc-split-even">
            <label className="tbc-label">
              Anggaran awal (Rp)
              <input
                className="tbc-input"
                inputMode="numeric"
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
              />
            </label>
            <label className="tbc-label">
              Tenggat target
              <input
                className="tbc-input"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
              />
            </label>
          </div>

          <label className="tbc-label max-w-[180px]">
            Jatah putaran revisi
            <input
              className="tbc-input"
              type="number"
              min={1}
              max={10}
              value={revisionQuota}
              onChange={(e) => setRevisionQuota(e.target.value)}
            />
          </label>

          <div>
            <button type="submit" className="tbc-btn tbc-btn-primary">
              Simpan draf proyek
            </button>
          </div>
        </form>
      </section>

      <aside className="tbc-ledger" aria-labelledby="preview-heading">
        <div className="tbc-surface-head">
          <div>
            <h2 id="preview-heading">Pratinjau lembar kesepakatan</h2>
            <p>Diperbarui langsung saat Anda mengetik.</p>
          </div>
          <span className="tbc-status tbc-status-muted">Draf</span>
        </div>

        <div className="tbc-preview-body">
          <div className="tbc-preview-block">
            <span className="tbc-preview-kicker">Judul proyek</span>
            <strong className="text-[15px] text-[#0f172a]">
              {title.trim() || 'Belum diisi'}
            </strong>
          </div>

          <div className="tbc-preview-2col">
            <div className="tbc-preview-cell">
              <span className="tbc-preview-kicker">Anggaran awal</span>
              <strong className="text-[15px] text-[#0f172a]">
                {numericBudget > 0 ? formatRupiah(numericBudget) : 'Belum diisi'}
              </strong>
            </div>
            <div className="tbc-preview-cell">
              <span className="tbc-preview-kicker">Jatah revisi</span>
              <strong className="text-[15px] text-[#0f172a]">
                {parsedRevision} putaran
              </strong>
            </div>
          </div>

          <div className="tbc-preview-block">
            <span className="tbc-preview-kicker">Tenggat target</span>
            <span className="font-semibold text-[#0f172a]">{deadline.trim() || 'Menyesuaikan'}</span>
          </div>

          <div className="tbc-preview-block">
            <span className="tbc-preview-kicker">Ringkasan kebutuhan</span>
            <p className="m-0 whitespace-pre-wrap text-[#334155]">
              {brief.trim() || 'Tulis deskripsi kebutuhan proyek di sisi kiri.'}
            </p>
          </div>
        </div>
      </aside>
    </div>
  )
}
