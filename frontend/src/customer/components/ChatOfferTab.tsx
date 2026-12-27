import { useState, type FormEvent } from 'react'
import { calculateSelectedOfferTotal, formatRupiah } from '../data'
import type { CustomerProjectState } from '../types'

type Props = {
  project: CustomerProjectState
  onSendMessage: (text: string) => void
  onToggleOfferItem: (id: string) => void
  onApproveOffer: () => void
  onRejectOffer: () => void
  onOpenPdfPreview: () => void
}

export default function ChatOfferTab({
  project,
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

      <div className="tbc-split tbc-split-chat">
        <section className="tbc-surface tbc-card-flex" aria-labelledby="chat-heading">
          <div className="tbc-surface-head tbc-head-aligned">
            <div className="tbc-head-row">
              <h2 id="chat-heading">Percakapan proyek</h2>
              <span className="tbc-status tbc-status-muted">{project.messages.length} pesan</span>
            </div>
            <p>Semua permintaan tercatat dalam satu alur agar mudah ditelusuri.</p>
          </div>

          <div className="tbc-chat-body tbc-grow" aria-live="polite">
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
                    <div className="tbc-notice-warn tbc-msg-warn">
                      Kata ambigu: <strong>{msg.ambiguousPhrases.join(', ')}</strong>. Perjelas rincian fitur sebelum disepakati.
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          <form className="tbc-chat-composer" onSubmit={handleSendChat}>
            <label className="sr-only" htmlFor="chat-composer-input">
              Tulis pesan untuk freelancer
            </label>
            <textarea
              id="chat-composer-input"
              className="tbc-textarea tbc-textarea-compact"
              rows={2}
              value={composer}
              onChange={(e) => setComposer(e.target.value)}
              placeholder="Tulis pesan untuk freelancer..."
            />
            <div className="tbc-composer-foot">
              <span className="text-[12px] text-[#475569]">Terkirim sebagai pelanggan</span>
              <button type="submit" className="tbc-btn tbc-btn-cobalt">
                Kirim pesan
              </button>
            </div>
          </form>
        </section>

        <section className="tbc-ledger tbc-card-flex" aria-labelledby="offer-heading">
          <div className="tbc-surface-head tbc-head-aligned">
            <div className="tbc-head-row">
              <h2 id="offer-heading">Penawaran tambahan (v{project.offerVersion})</h2>
              <span
                className={
                  project.offerStatus === 'Menunggu persetujuan Anda'
                    ? 'tbc-status tbc-status-warn'
                    : project.offerStatus === 'Ditolak'
                      ? 'tbc-status tbc-status-danger'
                      : 'tbc-status tbc-status-ok'
                }
              >
                {project.offerStatus === 'Menunggu persetujuan Anda' ? 'Menunggu' : project.offerStatus}
              </span>
            </div>
            <p>Pilih fitur tambahan yang ingin Anda setujui.</p>
          </div>

          <div className="tbc-ledger-list tbc-grow">
            {project.offerItems.map((item) => (
              <div
                key={item.id}
                className={item.selected ? 'tbc-ledger-row is-selected' : 'tbc-ledger-row'}
              >
                <div className="tbc-offer-top">
                  <label className="tbc-offer-check">
                    <input
                      type="checkbox"
                      checked={item.selected}
                      disabled={offerLocked}
                      onChange={() => onToggleOfferItem(item.id)}
                      className="h-4 w-4 accent-[#0b5b98]"
                    />
                    <span className="tbc-offer-title">{item.label}</span>
                  </label>
                  <strong className="tbc-offer-price">
                    {formatRupiah(item.price)}
                  </strong>
                </div>
                <p className="tbc-offer-desc">
                  <span className="tbc-inline-clause">{item.clauseRef}</span>
                  {item.reason}
                </p>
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
            <div className="tbc-total-sub">
              <span>Proyeksi nilai proyek</span>
              <strong>{formatRupiah(project.baseValue + selectedTotal)}</strong>
            </div>
            <div className="tbc-offer-actions">
              {!offerLocked && (
                <button type="button" className="tbc-btn tbc-btn-primary tbc-btn-full" onClick={handleApprove}>
                  Setujui pilihan ini
                </button>
              )}
              <div className={offerLocked ? 'tbc-offer-secondary-single' : 'tbc-offer-secondary'}>
                <button type="button" className="tbc-btn tbc-btn-secondary" onClick={onOpenPdfPreview}>
                  Pratinjau PDF
                </button>
                {!offerLocked && (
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
                )}
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}
