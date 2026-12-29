import { AnalysisConsent, AnalysisPanel } from '../../components/ai/AnalysisPanel'
import { useAnalyses } from '../../lib/analysisApi'
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { Link } from 'react-router-dom'
import { useProfile } from '../../accounts'
import {
  formatChatTime,
  useCreateProject,
  useMyProjects,
  useProjectMessages,
  useSendProjectMessage,
} from '../../lib/chatApi'
import { useFreelancers, useInviteFreelancerById } from '../../lib/workspaceApi'
import {
  calculateSelectedOfferTotal,
  detectAmbiguousPhrases,
  formatRupiah,
} from '../data'
import type { CustomerProjectState } from '../types'

type Props = {
  project: CustomerProjectState
  rawOfferStatus?: string
  offerBusy?: boolean
  onSelectProjectId?: (projectId: number) => void
  onSendMessage: (text: string) => void
  onToggleOfferItem: (id: string, nextSelected: boolean) => Promise<void>
  onApproveOffer: () => Promise<void>
  onRejectOffer: () => Promise<void>
  onOpenPdfPreview: () => void
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[1][0]).toUpperCase()
}

function formatDateGroup(iso: string): string {
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (!match) return 'Percakapan'
  const [, year, month, day] = match
  const now = new Date()
  const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  if (`${year}-${month}-${day}` === todayKey) return 'Hari ini'
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']
  return `${Number(day)} ${months[Number(month) - 1] ?? month} ${year}`
}

export default function ChatOfferTab({
  project,
  rawOfferStatus,
  offerBusy = false,
  onSelectProjectId,
  onSendMessage,
  onToggleOfferItem,
  onApproveOffer,
  onRejectOffer,
  onOpenPdfPreview,
}: Props) {
  const [composer, setComposer] = useState('')
  const [errorMsg, setErrorMsg] = useState('')
  const [feedback, setFeedback] = useState('')
  const [newProjName, setNewProjName] = useState('')
  const [selectedFreelancerId, setSelectedFreelancerId] = useState('')
  const chatEndRef = useRef<HTMLDivElement>(null)

  const { data: account } = useProfile()
  const isLoggedIn = Boolean(account)
  const isCustomerAccount = account?.role === 'Pelanggan biasa'

  const apiProjectsQuery = useMyProjects(isLoggedIn)
  const apiProjects = apiProjectsQuery.data ?? []

  const parsedPropId = Number(project.id)
  const liveProjectId = isLoggedIn && Number.isFinite(parsedPropId) && parsedPropId > 0
    ? parsedPropId
    : isLoggedIn
      ? (apiProjects[0]?.id ?? null)
      : null
  const activeApiProject = apiProjects.find((p) => p.id === liveProjectId) ?? null
  const ai = useAnalyses(liveProjectId)
  const liveMessagesQuery = useProjectMessages(liveProjectId)
  const sendLiveMessage = useSendProjectMessage()
  const createProject = useCreateProject()
  const inviteFreelancerById = useInviteFreelancerById()
  const freelancersQuery = useFreelancers(
    isLoggedIn && isCustomerAccount && liveProjectId !== null,
    { projectId: liveProjectId },
  )
  const freelancers = freelancersQuery.data ?? []
  const availableFreelancers = freelancers.filter((f) => !f.invited)
  const effectiveFreelancerId =
    availableFreelancers.some((f) => String(f.user_id) === selectedFreelancerId)
      ? selectedFreelancerId
      : availableFreelancers[0]
        ? String(availableFreelancers[0].user_id)
        : ''

  const usingLiveChat = isLoggedIn && liveProjectId !== null
  const displayMessages = usingLiveChat
    ? (liveMessagesQuery.data ?? []).map((m) => {
        const isSelf = m.sender_id === account?.id
        return {
          id: String(m.id),
          senderName: m.sender_name,
          senderLabel: isSelf ? `${m.sender_name} (Anda)` : m.sender_name,
          isSelf,
          text: m.body,
          timestamp: formatChatTime(m.created_at),
          dateGroup: formatDateGroup(m.created_at),
          ambiguousPhrases: m.sender_role === 'Pelanggan biasa' ? detectAmbiguousPhrases(m.body) : [],
        }
      })
    : project.messages.map((m) => ({
        id: m.id,
        senderName: m.sender === 'Klien' ? 'Anda' : 'Freelancer',
        senderLabel: m.sender === 'Klien' ? 'Anda' : 'Freelancer',
        isSelf: m.sender === 'Klien',
        text: m.text,
        timestamp: m.timestamp,
        dateGroup: 'Hari ini',
        ambiguousPhrases: m.ambiguousPhrases,
      }))

  const effectiveOfferStatus = rawOfferStatus ?? project.offerStatus
  const hasOffers = project.offerItems.length > 0
  const selectedTotal = calculateSelectedOfferTotal(project.offerItems)
  const selectedCount = project.offerItems.filter((i) => i.selected).length
  const offerLocked = !hasOffers || effectiveOfferStatus !== 'Menunggu persetujuan Anda'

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
      onSelectProjectId?.(created.id)
      setNewProjName('')
      setFeedback(`Proyek #${created.id} dibuat. Pilih freelancer dari daftar lalu klik Undang untuk mulai chat.`)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membuat proyek.')
    }
  }

  async function handleInvite(event: FormEvent) {
    event.preventDefault()
    if (!liveProjectId || !effectiveFreelancerId) return
    const target = availableFreelancers.find((f) => String(f.user_id) === effectiveFreelancerId)
    setErrorMsg('')
    setFeedback('')
    try {
      await inviteFreelancerById.mutateAsync({
        projectId: liveProjectId,
        freelancerId: Number(effectiveFreelancerId),
      })
      setSelectedFreelancerId('')
      setFeedback(
        `Undangan untuk ${target?.display_name ?? 'freelancer'} terkirim. Pilih freelancer setelah undangan diterima.`,
      )
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengundang freelancer.')
    }
  }

  async function handleToggle(id: string, nextSelected: boolean) {
    setErrorMsg('')
    try {
      await onToggleOfferItem(id, nextSelected)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memperbarui pilihan fitur.')
    }
  }

  async function handleApprove() {
    if (selectedCount === 0) {
      setErrorMsg('Pilih minimal satu fitur tambahan, atau tekan Tolak.')
      return
    }
    setErrorMsg('')
    setFeedback('')
    try {
      await onApproveOffer()
      setFeedback(
        `Persetujuan tersimpan untuk ${selectedCount} fitur tambahan (${formatRupiah(selectedTotal)}). Nilai proyek menjadi ${formatRupiah(project.baseValue + selectedTotal)}.`,
      )
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyetujui penawaran.')
    }
  }

  async function handleReject() {
    setErrorMsg('')
    setFeedback('')
    try {
      await onRejectOffer()
      setFeedback(
        `Penawaran tambahan ditolak. Nilai proyek tetap ${formatRupiah(project.baseValue + project.approvedAddonValue)}.`,
      )
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menolak penawaran.')
    }
  }

  const offerBadgeClass =
    effectiveOfferStatus === 'Menunggu persetujuan Anda'
      ? 'tbc-status tbc-status-warn'
      : effectiveOfferStatus === 'Ditolak'
        ? 'tbc-status tbc-status-danger'
        : effectiveOfferStatus === 'Belum ada penawaran'
          ? 'tbc-status tbc-status-muted'
          : 'tbc-status tbc-status-ok'

  return (
    <div className="grid gap-4">
      {feedback && <p role="status" className="tbc-notice-ok">{feedback}</p>}
      {errorMsg && <p role="alert" className="tbc-notice-err">{errorMsg}</p>}

      {isLoggedIn ? (
        <div className="tbc-live-bar">
          <div className="tbc-live-bar-left">
            <span className="tbc-status tbc-status-ok">Live</span>
            {apiProjects.length > 0 ? (
              <select
                className="tbc-switcher-select tbc-live-select"
                aria-label="Pilih proyek chat server"
                value={liveProjectId ?? ''}
                onChange={(e) => onSelectProjectId?.(Number(e.target.value))}
              >
                {apiProjects.map((p) => (
                  <option key={p.id} value={p.id}>
                    #{p.id} · {p.name}
                  </option>
                ))}
              </select>
            ) : (
              <span className="text-[12.5px] text-[#334155]">
                Belum ada proyek aktif. Buat proyek untuk mulai chat dengan freelancer.
              </span>
            )}
          </div>

          {isCustomerAccount ? (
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
                freelancersQuery.isError ? (
                  <div className="tbc-live-inline" role="alert">
                    <span className="text-[12px] font-semibold text-[#a11d12]">
                      Gagal memuat daftar freelancer.
                    </span>
                    <button
                      type="button"
                      className="tbc-btn tbc-btn-secondary"
                      onClick={() => void freelancersQuery.refetch()}
                    >
                      Coba lagi
                    </button>
                  </div>
                ) : (
                  <form className="tbc-live-inline" onSubmit={handleInvite}>
                    <select
                      className="tbc-switcher-select tbc-live-select"
                      aria-label="Pilih freelancer untuk diundang"
                      disabled={
                        freelancersQuery.isPending ||
                        availableFreelancers.length === 0 ||
                        inviteFreelancerById.isPending
                      }
                      value={effectiveFreelancerId}
                      onChange={(e) => setSelectedFreelancerId(e.target.value)}
                    >
                      {freelancersQuery.isPending ? (
                        <option value="">Memuat freelancer...</option>
                      ) : freelancers.length === 0 ? (
                        <option value="">Belum ada freelancer terdaftar</option>
                      ) : availableFreelancers.length === 0 ? (
                        <option value="">Semua freelancer sudah tergabung</option>
                      ) : (
                        availableFreelancers.map((f) => (
                          <option key={f.user_id} value={String(f.user_id)}>
                            {f.display_name} · {formatRupiah(f.rate)}
                          </option>
                        ))
                      )}
                    </select>
                    <button
                      type="submit"
                      className="tbc-btn tbc-btn-cobalt"
                      disabled={
                        freelancersQuery.isPending ||
                        !effectiveFreelancerId ||
                        inviteFreelancerById.isPending
                      }
                    >
                      {inviteFreelancerById.isPending ? 'Mengundang...' : 'Undang'}
                    </button>
                  </form>
                )
              )}
            </div>
          ) : (
            <div className="tbc-live-actions">
              <span className="text-[12.5px] text-[#475569]">
                Masuk sebagai <strong>{account?.name}</strong> (Freelancer)
              </span>
              <Link to="/freelancer" className="tbc-btn tbc-btn-secondary">
                Buka dashboard Freelancer
              </Link>
            </div>
          )}
        </div>
      ) : (
        <div className="tbc-live-bar">
          <div className="tbc-live-bar-left">
            <span className="tbc-status tbc-status-muted">Simulasi lokal</span>
            <span className="text-[12.5px] text-[#475569]">
              Masuk untuk mengaktifkan chat live antar akun pelanggan &amp; freelancer.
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
                ? `Proyek #${activeApiProject.id} · ${activeApiProject.name} · Terhubung langsung`
                : 'Semua permintaan tercatat dalam satu alur agar mudah ditelusuri.'}
            </p>
          </div>

          <AnalysisConsent ai={ai} />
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
              <p className="text-[13px] text-[#475569]">Memuat pesan...</p>
            ) : displayMessages.length === 0 ? (
              <p className="text-[13px] text-[#475569]">
                Belum ada percakapan. Kirim pesan pertama melalui kolom di bawah.
              </p>
            ) : (
              displayMessages.map((msg, idx) => {
                const showDate = idx === 0 || displayMessages[idx - 1].dateGroup !== msg.dateGroup
                return (
                  <div key={msg.id} className="tbc-msg-entry">
                    {showDate && (
                      <div className="tbc-date-sep" aria-hidden="true">
                        <span>{msg.dateGroup}</span>
                      </div>
                    )}
                    <div className={msg.isSelf ? 'tbc-msg tbc-msg-client' : 'tbc-msg-row-in'}>
                      {!msg.isSelf && (
                        <span className="tbc-msg-avatar" aria-hidden="true">
                          {getInitials(msg.senderName)}
                        </span>
                      )}
                      <div className={msg.isSelf ? 'tbc-msg-inner' : 'tbc-msg tbc-msg-freelancer'}>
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
                    </div>
                    {usingLiveChat && isCustomerAccount && msg.isSelf && <AnalysisPanel ai={ai} messageId={Number(msg.id)} />}
                  </div>
                )
              })
            )}
            <div ref={chatEndRef} />
          </div>

          <form className="tbc-chat-composer" onSubmit={handleSendChat}>
            <label className="sr-only" htmlFor="chat-composer-input">
              Tulis pesan proyek
            </label>
            <textarea
              id="chat-composer-input"
              className="tbc-textarea tbc-textarea-compact"
              rows={2}
              value={composer}
              onChange={(e) => setComposer(e.target.value)}
              onKeyDown={handleComposerKeyDown}
              placeholder={
                isCustomerAccount || !isLoggedIn
                  ? 'Tulis pesan untuk freelancer... (Enter kirim, Shift+Enter baris baru)'
                  : 'Tulis balasan di proyek ini... (Enter kirim, Shift+Enter baris baru)'
              }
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
              <span className={offerBadgeClass}>
                {effectiveOfferStatus === 'Menunggu persetujuan Anda'
                  ? 'Menunggu'
                  : effectiveOfferStatus === 'Belum ada penawaran'
                    ? 'Kosong'
                    : effectiveOfferStatus}
              </span>
            </div>
            <p>Tersinkronisasi langsung dengan panel penawaran freelancer.</p>
          </div>

          <div className="tbc-ledger-list tbc-grow">
            {!hasOffers ? (
              <div className="tbc-surface-pad text-[13px] text-[#475569]">
                Belum ada penawaran tambahan dari freelancer untuk proyek ini.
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
                        disabled={offerLocked || offerBusy}
                        onChange={() => void handleToggle(item.id, !item.selected)}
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
                    {item.reason || 'Penambahan fitur di luar ruang lingkup awal.'}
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
                <button
                  type="button"
                  disabled={offerBusy}
                  className="tbc-btn tbc-btn-primary tbc-btn-full"
                  onClick={() => void handleApprove()}
                >
                  {offerBusy ? 'Menyimpan...' : 'Setujui pilihan ini'}
                </button>
              )}
              <div className={offerLocked ? 'tbc-offer-secondary-single' : 'tbc-offer-secondary'}>
                <button type="button" className="tbc-btn tbc-btn-secondary" onClick={onOpenPdfPreview}>
                  Pratinjau PDF
                </button>
                {!offerLocked && (
                  <button
                    type="button"
                    disabled={offerBusy}
                    className="tbc-btn tbc-btn-danger"
                    onClick={() => void handleReject()}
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
