import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { Link } from 'react-router-dom'
import { useProfile } from '../../accounts'
import {
  formatChatTime,
  useCreateProject,
  useInviteFreelancer,
  useMyProjects,
  useProjectMessages,
  useSendProjectMessage,
} from '../../lib/chatApi'
import {
  calculateSelectedOfferTotal,
  detectAmbiguousPhrases,
  formatRupiah,
} from '../data'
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
  const [selectedApiProjectId, setSelectedApiProjectId] = useState<number | null>(null)
  const [newProjName, setNewProjName] = useState('')
  const [inviteEmail, setInviteEmail] = useState('')
  const chatEndRef = useRef<HTMLDivElement>(null)

  const { data: account } = useProfile()
  const isLoggedIn = Boolean(account)
  const isCustomerAccount = account?.role === 'Pelanggan biasa'

  const apiProjectsQuery = useMyProjects(isLoggedIn)
  const apiProjects = apiProjectsQuery.data ?? []

  const liveProjectId = isLoggedIn ? (selectedApiProjectId ?? apiProjects[0]?.id ?? null) : null
  const activeApiProject = apiProjects.find((p) => p.id === liveProjectId) ?? null
  const liveMessagesQuery = useProjectMessages(liveProjectId)
  const sendLiveMessage = useSendProjectMessage()
  const createProject = useCreateProject()
  const inviteFreelancer = useInviteFreelancer()

  const usingLiveChat = isLoggedIn && liveProjectId !== null
  const displayMessages = usingLiveChat
    ? (liveMessagesQuery.data ?? []).map((m) => ({
        id: String(m.id),
        senderLabel: m.sender_role === 'Pelanggan biasa' ? `${m.sender_name} (Anda)` : `${m.sender_name} (Freelancer)`,
        isClient: m.sender_role === 'Pelanggan biasa',
        text: m.body,
        timestamp: formatChatTime(m.created_at),
        ambiguousPhrases: m.sender_role === 'Pelanggan biasa' ? detectAmbiguousPhrases(m.body) : [],
      }))
    : project.messages.map((m) => ({
        id: m.id,
        senderLabel: m.sender === 'Klien' ? 'Anda' : 'Freelancer',
        isClient: m.sender === 'Klien',
        text: m.text,
        timestamp: m.timestamp,
        ambiguousPhrases: m.ambiguousPhrases,
      }))

  const selectedTotal = calculateSelectedOfferTotal(project.offerItems)
  const selectedCount = project.offerItems.filter((i) => i.selected).length
  const offerLocked = project.offerStatus !== 'Menunggu persetujuan Anda'

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [displayMessages.length, liveProjectId])

  function handleComposerKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      event.currentTarget.form?.requestSubmit()
    }
  }

  async function handleSendChat(event: FormEvent) {
    event.preventDefault()
    const clean = composer.trim()
    if (!clean) {
      setErrorMsg('Tulis pesan terlebih dahulu sebelum mengirim.')
      return
    }
    setErrorMsg('')
    if (usingLiveChat && liveProjectId !== null) {
      try {
        await sendLiveMessage.mutateAsync({ projectId: liveProjectId, body: clean })
        setComposer('')
        setFeedback('Pesan tersimpan di server dan dikirim ke freelancer.')
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Gagal mengirim pesan.')
      }
      return
    }
    onSendMessage(clean)
    setComposer('')
    setFeedback('Pesan terkirim ke simulasi lokal.')
  }

  async function handleCreateApiProject(event: FormEvent) {
    event.preventDefault()
    const clean = newProjName.trim()
    if (!clean) return
    setErrorMsg('')
    try {
      const created = await createProject.mutateAsync(clean)
      setSelectedApiProjectId(created.id)
      setNewProjName('')
      setFeedback(`Proyek backend #${created.id} dibuat. Undang freelancer lewat email untuk mulai chat.`)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membuat proyek.')
    }
  }

  async function handleInvite(event: FormEvent) {
    event.preventDefault()
    if (!liveProjectId || !inviteEmail.trim()) return
    setErrorMsg('')
    try {
      await inviteFreelancer.mutateAsync({ projectId: liveProjectId, email: inviteEmail.trim() })
      setInviteEmail('')
      setFeedback('Freelancer berhasil ditambahkan ke proyek chat ini.')
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengundang freelancer.')
    }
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

      {isLoggedIn ? (
        <div className="tbc-live-bar">
          <div className="tbc-live-bar-left">
            <span className="tbc-status tbc-status-ok">Chat Live (MySQL)</span>
            {apiProjects.length > 0 ? (
              <select
                className="tbc-switcher-select tbc-live-select"
                aria-label="Pilih proyek chat server"
                value={selectedApiProjectId ?? ''}
                onChange={(e) => setSelectedApiProjectId(Number(e.target.value))}
              >
                {apiProjects.map((p) => (
                  <option key={p.id} value={p.id}>
                    #{p.id} · {p.name}
                  </option>
                ))}
              </select>
            ) : (
              <span className="text-[12.5px] text-[#334155]">
                Belum ada proyek backend. Buat proyek untuk mulai chat real-time.
              </span>
            )}
          </div>

          {isCustomerAccount && (
            <div className="tbc-live-actions">
              <form className="tbc-live-inline" onSubmit={handleCreateApiProject}>
                <input
                  className="tbc-input tbc-input-sm"
                  value={newProjName}
                  onChange={(e) => setNewProjName(e.target.value)}
                  placeholder="Proyek chat baru..."
                />
                <button type="submit" className="tbc-btn tbc-btn-quiet" disabled={createProject.isPending}>
                  Buat
                </button>
              </form>
              {liveProjectId !== null && (
                <form className="tbc-live-inline" onSubmit={handleInvite}>
                  <input
                    className="tbc-input tbc-input-sm"
                    type="email"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    placeholder="Email freelancer..."
                  />
                  <button type="submit" className="tbc-btn tbc-btn-cobalt" disabled={inviteFreelancer.isPending}>
                    Undang
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="tbc-live-bar">
          <div className="tbc-live-bar-left">
            <span className="tbc-status tbc-status-muted">Simulasi lokal</span>
            <span className="text-[12.5px] text-[#475569]">
              Masuk untuk mengaktifkan chat live antar akun pelanggan & freelancer.
            </span>
          </div>
          <Link to="/login" className="tbc-btn tbc-btn-secondary">
            Masuk akun
          </Link>
        </div>
      )}

      <div className="tbc-split tbc-split-chat">
        <section className="tbc-surface tbc-card-flex" aria-labelledby="chat-heading">
          <div className="tbc-surface-head tbc-head-aligned">
            <div className="tbc-head-row">
              <h2 id="chat-heading">Percakapan proyek</h2>
              <span className="tbc-status tbc-status-muted">{displayMessages.length} pesan</span>
            </div>
            <p>
              {usingLiveChat && activeApiProject
                ? `Proyek #${activeApiProject.id} · ${activeApiProject.name} (auto-sync 2,5 dtk)`
                : 'Semua permintaan tercatat dalam satu alur agar mudah ditelusuri.'}
            </p>
          </div>

          <div className="tbc-chat-body tbc-grow" aria-live="polite">
            {isLoggedIn && apiProjectsQuery.isError ? (
              <p role="alert" className="tbc-notice-err">
                {apiProjectsQuery.error instanceof Error
                  ? apiProjectsQuery.error.message
                  : 'Gagal memuat daftar proyek dari server.'}
              </p>
            ) : usingLiveChat && liveMessagesQuery.isError ? (
              <p role="alert" className="tbc-notice-err">
                {liveMessagesQuery.error instanceof Error
                  ? liveMessagesQuery.error.message
                  : 'Gagal memuat pesan dari server.'}
              </p>
            ) : usingLiveChat && liveMessagesQuery.isPending ? (
              <p className="text-[13px] text-[#475569]">Memuat pesan dari server...</p>
            ) : displayMessages.length === 0 ? (
              <p className="text-[13px] text-[#475569]">
                Belum ada percakapan. Kirim pesan pertama melalui kolom di bawah.
              </p>
            ) : (
              displayMessages.map((msg) => (
                <div
                  key={msg.id}
                  className={msg.isClient ? 'tbc-msg tbc-msg-client' : 'tbc-msg tbc-msg-freelancer'}
                >
                  <span className="tbc-msg-meta">
                    {msg.senderLabel} · {msg.timestamp}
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
            <div ref={chatEndRef} />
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
              onKeyDown={handleComposerKeyDown}
              placeholder="Tulis pesan untuk freelancer... (Enter kirim, Shift+Enter baris baru)"
            />
            <div className="tbc-composer-foot">
              <span className="text-[12px] text-[#475569]">
                {usingLiveChat ? `Terkirim sebagai ${account?.name}` : 'Terkirim sebagai pelanggan (simulasi)'}
              </span>
              <button
                type="submit"
                className="tbc-btn tbc-btn-cobalt"
                disabled={sendLiveMessage.isPending}
              >
                {sendLiveMessage.isPending ? 'Mengirim...' : 'Kirim pesan'}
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
            {project.offerItems.length === 0 ? (
              <div className="tbc-surface-pad text-[13px] text-[#475569]">
                Belum ada penawaran tambahan untuk proyek ini.
              </div>
            ) : (
              project.offerItems.map((item) => (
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
              ))
            )}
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
