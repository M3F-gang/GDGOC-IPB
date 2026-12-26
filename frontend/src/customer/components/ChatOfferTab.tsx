import { useState, type FormEvent } from 'react'
import { calculateSelectedOfferTotal, formatRupiah } from '../data'
import type { CustomerProjectState } from '../types'

type Props = {
  project: CustomerProjectState
  onToggleConsent: (accepted: boolean) => void
  onSendMessage: (text: string) => void
  onToggleOfferItem: (id: string) => void
  onApproveOffer: () => void
  onRejectOffer: () => void
  onOpenPdfPreview: () => void
}

export default function ChatOfferTab({
  project,
  onToggleConsent,
  onSendMessage,
  onToggleOfferItem,
  onApproveOffer,
  onRejectOffer,
  onOpenPdfPreview,
}: Props) {
  const [composer, setComposer] = useState('')
  const [errorMsg, setErrorMsg] = useState('')
  const [feedback, setFeedback] = useState('')

  const selectedTotal = calculateSelectedOfferTotal(project.offerItems)
  const selectedCount = project.offerItems.filter((i) => i.selected).length
  const offerLocked = project.offerStatus !== 'Menunggu persetujuan Anda'

  function handleSendChat(event: FormEvent) {
    event.preventDefault()
    const clean = composer.trim()
    if (!clean) {
      setErrorMsg('Tulis pesan terlebih dahulu sebelum mengirim.')
      return
    }
    setErrorMsg('')
    onSendMessage(clean)
    setComposer('')
    setFeedback('Pesan terkirim ke ruang proyek.')
  }

  function handleApprove() {
    if (selectedCount === 0) {
      setErrorMsg('Pilih minimal satu fitur tambahan, atau tekan Tolak.')
      return
    }
    setErrorMsg('')
    onApproveOffer()
    setFeedback(
      `Persetujuan dicatat untuk ${selectedCount} fitur tambahan (${formatRupiah(selectedTotal)}). Nilai proyek menjadi ${formatRupiah(project.baseValue + selectedTotal)}.`,
    )
  }

  return (
    <div className="grid gap-4">
      {feedback && <p role="status" className="tbc-notice-ok">{feedback}</p>}
      {errorMsg && <p role="alert" className="tbc-notice-err">{errorMsg}</p>}

      <div className="tbc-consent-bar">
        <span>
          Chat dalam aplikasi dibaca agen AI untuk memeriksa kesepakatan dan menandai kata ambigu. Keputusan tetap milik Anda.
        </span>
        <label className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap font-bold text-[#08497b]">
          <input
            type="checkbox"
            checked={project.agentConsentAccepted}
            onChange={(e) => onToggleConsent(e.target.checked)}
            className="h-4 w-4 accent-[#0b5b98]"
          />
          Setuju dibaca agen
        </label>
      </div>

      <div className="tbc-split">
        <section className="tbc-surface" aria-labelledby="chat-heading">
          <div className="tbc-surface-head">
            <div>
              <h2 id="chat-heading">Percakapan proyek</h2>
              <p>Semua permintaan tercatat dalam satu alur agar mudah ditelusuri.</p>
            </div>
            <span className="tbc-status tbc-status-muted">{project.messages.length} pesan</span>
          </div>

          <div className="tbc-chat-body" aria-live="polite">
            {project.messages.length === 0 ? (
              <p className="text-[13px] text-[#475569]">
                Belum ada percakapan. Kirim pesan pertama melalui kolom di bawah.
              </p>
            ) : (
              project.messages.map((msg) => (
                <div
                  key={msg.id}
                  className={msg.sender === 'Klien' ? 'tbc-msg tbc-msg-client' : 'tbc-msg tbc-msg-freelancer'}
                >
                  <span className="tbc-msg-meta">
                    {msg.sender === 'Klien' ? 'Anda' : 'Freelancer'} · {msg.timestamp}
                  </span>
                  <p className="tbc-msg-text">{msg.text}</p>
                  {msg.ambiguousPhrases.length > 0 && (
                    <div className="tbc-notice-warn">
                      Kata ambigu terdeteksi: {msg.ambiguousPhrases.join(', ')}. Perjelas rincian fitur sebelum disepakati.
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          <form className="tbc-chat-composer" onSubmit={handleSendChat}>
            <label className="tbc-label">
              Kirim pesan sebagai pelanggan
              <textarea
                className="tbc-textarea"
                value={composer}
                onChange={(e) => setComposer(e.target.value)}
                placeholder="Contoh: Saya setuju tambah dashboard admin dulu, pembayaran online menyusul."
              />
            </label>
            <div className="flex justify-end">
              <button type="submit" className="tbc-btn tbc-btn-cobalt">
                Kirim pesan
              </button>
            </div>
          </form>
        </section>

        <section className="tbc-ledger" aria-labelledby="offer-heading">
          <div className="tbc-surface-head">
            <div>
              <h2 id="offer-heading">Lembar penawaran tambahan (v{project.offerVersion})</h2>
              <p>Centang fitur yang Anda setujui. Nilai proyek tidak berubah tanpa izin Anda.</p>
            </div>
            <span
              className={
                project.offerStatus === 'Menunggu persetujuan Anda'
                  ? 'tbc-status tbc-status-warn'
                  : project.offerStatus === 'Ditolak'
                    ? 'tbc-status tbc-status-danger'
                    : 'tbc-status tbc-status-ok'
              }
            >
              {project.offerStatus}
            </span>
          </div>

          <div className="tbc-ledger-list">
            {project.offerItems.map((item) => (
              <div
                key={item.id}
                className={item.selected ? 'tbc-ledger-row is-selected' : 'tbc-ledger-row'}
              >
                <div className="flex items-start justify-between gap-3">
                  <label className="flex cursor-pointer items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={item.selected}
                      disabled={offerLocked}
                      onChange={() => onToggleOfferItem(item.id)}
                      className="h-4 w-4 accent-[#0b5b98]"
                    />
                    <span className="text-[14px] font-extrabold text-[#0f172a]">{item.label}</span>
                  </label>
                  <strong className="text-[14px] font-extrabold text-[#0f172a]">
                    {formatRupiah(item.price)}
                  </strong>
                </div>
                <div className="flex flex-wrap items-center gap-2 pl-6">
                  <span className="tbc-status tbc-status-muted">{item.clauseRef}</span>
                  <span className="text-[12.5px] text-[#475569]">{item.reason}</span>
                </div>
              </div>
            ))}
          </div>

          <div className="tbc-ledger-total">
            <div className="tbc-total-line">
              <span className="text-[13px] font-semibold text-[#475569]">
                Tambahan terpilih ({selectedCount} fitur)
              </span>
              <span className="tbc-total-amount">{formatRupiah(selectedTotal)}</span>
            </div>
            <p className="m-0 text-[12.5px] text-[#475569]">
              Proyeksi nilai proyek jika disetujui:{' '}
              <strong className="text-[#0f172a]">{formatRupiah(project.baseValue + selectedTotal)}</strong>
            </p>
            <div className="flex flex-wrap gap-2">
              {!offerLocked && (
                <>
                  <button type="button" className="tbc-btn tbc-btn-primary" onClick={handleApprove}>
                    Setujui pilihan ini
                  </button>
                  <button
                    type="button"
                    className="tbc-btn tbc-btn-danger"
                    onClick={() => {
                      onRejectOffer()
                      setErrorMsg('')
                      setFeedback('Penawaran tambahan ditolak. Nilai proyek tetap Rp2.000.000.')
                    }}
                  >
                    Tolak
                  </button>
                </>
              )}
              <button type="button" className="tbc-btn tbc-btn-secondary" onClick={onOpenPdfPreview}>
                Pratinjau PDF
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}
