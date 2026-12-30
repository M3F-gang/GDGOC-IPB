import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  Check,
  CheckCheck,
  ExternalLink,
  FilePlus2,
  FolderKanban,
  Search,
  Send,
  UserPlus,
} from 'lucide-react'
import { useProfile } from '../../accounts'
import { AnalysisConsent, AnalysisPanel } from '../../components/ai/AnalysisPanel'
import { useAnalyses } from '../../lib/analysisApi'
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
  projects?: CustomerProjectState[]
  readCounts?: Record<string, number>
  rawOfferStatus?: string
  offerBusy?: boolean
  onMarkThreadRead?: (projectId: string, msgCount: number) => void
  onSelectProject?: (projectId: string) => void
  onSelectProjectId?: (projectId: number) => void
  onOpenDetail?: () => void
  onSendMessage: (text: string) => void
  onToggleOfferItem: (id: string, nextSelected: boolean) => Promise<void>
  onApproveOffer: () => Promise<void>
  onRejectOffer: () => Promise<void>
  onOpenPdfPreview: () => void
}

type ThreadFilter = 'semua' | 'aktif'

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
  projects,
  readCounts = {},
  rawOfferStatus,
  offerBusy = false,
  onMarkThreadRead,
  onSelectProject,
  onSelectProjectId,
  onOpenDetail,
  onSendMessage,
  onToggleOfferItem,
  onApproveOffer,
  onRejectOffer,
  onOpenPdfPreview,
}: Props) {
  const [composer, setComposer] = useState('')
  const [errorMsg, setErrorMsg] = useState('')
  const [feedback, setFeedback] = useState('')
  const [threadQuery, setThreadQuery] = useState('')
  const [threadFilter, setThreadFilter] = useState<ThreadFilter>('semua')
  const [selectedApiProjectId, setSelectedApiProjectId] = useState<number | null>(null)
  const [chatMode, setChatMode] = useState<'live' | 'simulasi' | null>(null)
  const [showNewProj, setShowNewProj] = useState(false)
  const [showInvite, setShowInvite] = useState(false)
  const [newProjName, setNewProjName] = useState('')
  const [selectedFreelancerId, setSelectedFreelancerId] = useState('')
  const chatEndRef = useRef<HTMLDivElement>(null)

  const { data: account } = useProfile()
  const isLoggedIn = Boolean(account)
  const isCustomerAccount = account?.role === 'Pelanggan biasa'

  const apiProjectsQuery = useMyProjects(isLoggedIn)
  const apiProjects = apiProjectsQuery.data ?? []

  const parsedProjId = Number(project.id)
  const defaultApiId =
    Number.isFinite(parsedProjId) && parsedProjId > 0 && apiProjects.some((p) => p.id === parsedProjId)
      ? parsedProjId
      : (apiProjects[0]?.id ?? null)
  const liveProjectId = isLoggedIn ? (selectedApiProjectId ?? defaultApiId) : null
  const activeApiProject = apiProjects.find((p) => p.id === liveProjectId) ?? null
  const usingLiveChat = isLoggedIn && liveProjectId !== null && chatMode !== 'simulasi'

  const ai = useAnalyses(usingLiveChat ? liveProjectId : null)
  const liveMessagesQuery = useProjectMessages(usingLiveChat ? liveProjectId : null)
  const sendLiveMessage = useSendProjectMessage()
  const createProject = useCreateProject()
  const inviteFreelancerById = useInviteFreelancerById()
  const freelancersQuery = useFreelancers(
    isLoggedIn && isCustomerAccount && liveProjectId !== null,
    { projectId: liveProjectId },
  )
  const availableFreelancers = (freelancersQuery.data ?? []).filter((f) => !f.invited)
  const effectiveFreelancerId =
    selectedFreelancerId && availableFreelancers.some((f) => String(f.user_id) === selectedFreelancerId)
      ? selectedFreelancerId
      : (availableFreelancers[0] ? String(availableFreelancers[0].user_id) : '')

  const displayMessages = usingLiveChat
    ? (liveMessagesQuery.data ?? []).map((m) => {
        const isSelf = m.sender_id === account?.id
        return {
          id: String(m.id),
          senderName: m.sender_name,
          senderLabel: isSelf ? 'Anda' : m.sender_name,
          isSelf,
          text: m.body,
          timestamp: formatChatTime(m.created_at),
          dateGroup: formatDateGroup(m.created_at),
          ambiguousPhrases:
            m.sender_role === 'Pelanggan biasa' ? detectAmbiguousPhrases(m.body) : [],
        }
      })
    : project.messages.map((m) => ({
        id: m.id,
        senderName: m.sender === 'Klien' ? 'Anda' : project.freelancerLabel,
        senderLabel: m.sender === 'Klien' ? 'Anda' : project.freelancerLabel,
        isSelf: m.sender === 'Klien',
        text: m.text,
        timestamp: m.timestamp,
        dateGroup: 'Hari ini',
        ambiguousPhrases: m.ambiguousPhrases,
      }))

  const demoProjects = projects && projects.length > 0 ? projects : [project]
  const q = threadQuery.trim().toLowerCase()

  const liveThreads = apiProjects
    .filter((p) => !q || p.name.toLowerCase().includes(q) || `#${p.id}`.includes(q))
    .map((p) => ({
      key: `live-${p.id}`,
      kind: 'live' as const,
      id: p.id,
      title: p.name,
      subtitle: `Proyek aktif #${p.id}`,
      badge: 'Aktif',
      active: usingLiveChat && liveProjectId === p.id,
    }))

  const simThreads =
    threadFilter === 'aktif'
      ? []
      : demoProjects
          .filter(
            (p) =>
              !q ||
              p.title.toLowerCase().includes(q) ||
              p.freelancerLabel.toLowerCase().includes(q) ||
              p.id.toLowerCase().includes(q),
          )
          .filter((p) => !apiProjects.some((ap) => String(ap.id) === p.id))
          .map((p) => {
            const unread = Math.max(0, p.messages.length - (readCounts[p.id] ?? 0))
            return {
              key: `sim-${p.id}`,
              kind: 'simulasi' as const,
              id: p.id,
              title: p.freelancerLabel,
              subtitle: p.title,
              msgCount: p.messages.length,
              badge: unread > 0 ? String(unread) : '',
              active: !usingLiveChat && project.id === p.id,
            }
          })

  const allThreads = [...liveThreads, ...simThreads]

  const selectedTotal = calculateSelectedOfferTotal(project.offerItems)
  const selectedCount = project.offerItems.filter((i) => i.selected).length
  const offerLocked = rawOfferStatus
    ? rawOfferStatus !== 'Menunggu persetujuan Anda'
    : project.offerStatus !== 'Menunggu persetujuan Anda'

  const doneCount = project.milestones.filter((m) => m.status === 'Disetujui').length
  const totalMilestones = project.milestones.length
  const progressPct = totalMilestones > 0 ? Math.round((doneCount / totalMilestones) * 100) : 0
  const isAllDone = totalMilestones > 0 && doneCount === totalMilestones

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [displayMessages.length, liveProjectId, usingLiveChat])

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
        setFeedback('Pesan tersimpan di server dan dikirim.')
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
      onSelectProjectId?.(created.id)
      setChatMode('live')
      setNewProjName('')
      setShowNewProj(false)
      setFeedback(`Proyek #${created.id} dibuat. Undang freelancer untuk mulai chat.`)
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
      setShowInvite(false)
      setFeedback(
        `Undangan untuk ${target?.display_name ?? 'freelancer'} terkirim. Pilih freelancer setelah undangan diterima.`,
      )
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengundang freelancer.')
    }
  }

  async function handleToggleItem(id: string, nextSelected: boolean) {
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

  const activeHeaderTitle =
    usingLiveChat && activeApiProject ? activeApiProject.name : project.freelancerLabel
  const liveStatusText =
    liveMessagesQuery.transportMode === 'realtime'
      ? 'Realtime'
      : liveMessagesQuery.transportMode === 'connecting'
        ? 'Menghubungkan...'
        : 'Live (polling 2,5 dtk)'
  const activeHeaderSub =
    usingLiveChat && activeApiProject
      ? `Proyek aktif #${activeApiProject.id} · ${liveStatusText}`
      : `#${project.id} · Simulasi lokal`

  return (
    <div className="tbc-chat-wrap">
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

      <div className="tbc-chat-3col">
        <aside className="tbc-surface tbc-chat-list-col" aria-label="Daftar percakapan">
          <div className="tbc-chat-list-head">
            <h2>Percakapan ({allThreads.length})</h2>
            {isCustomerAccount && (
              <button
                type="button"
                className="tbc-chat-icon-sq"
                title="Buat proyek chat baru"
                aria-label="Buat proyek chat baru"
                onClick={() => setShowNewProj((prev) => !prev)}
              >
                <FilePlus2 size={16} />
              </button>
            )}
          </div>

          {showNewProj && isCustomerAccount && (
            <form className="tbc-chat-inline-form" onSubmit={(e) => void handleCreateApiProject(e)}>
              <input
                className="tbc-input tbc-input-sm w-full"
                value={newProjName}
                onChange={(e) => setNewProjName(e.target.value)}
                placeholder="Nama proyek chat baru..."
              />
              <button type="submit" className="tbc-btn tbc-btn-primary tbc-btn-sm" disabled={createProject.isPending}>
                Buat
              </button>
            </form>
          )}

          <label className="tbc-chat-search" aria-label="Cari percakapan">
            <Search size={14} aria-hidden="true" />
            <input
              type="search"
              placeholder="Cari percakapan..."
              value={threadQuery}
              onChange={(e) => setThreadQuery(e.target.value)}
            />
          </label>

          <div className="tbc-chat-tabs" role="group" aria-label="Filter percakapan">
            {(
              [
                ['semua', 'Semua'],
                ['aktif', 'Proyek Aktif'],
              ] as [ThreadFilter, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={threadFilter === key ? 'tbc-chat-tab is-active' : 'tbc-chat-tab'}
                onClick={() => setThreadFilter(key)}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="tbc-chat-threads">
            {allThreads.length === 0 ? (
              <p className="m-0 p-3 text-[12.5px] text-[#64748b]">
                Tidak ada percakapan yang cocok.
              </p>
            ) : (
              allThreads.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  className={t.active ? 'tbc-thread-item is-active' : 'tbc-thread-item'}
                  onClick={() => {
                    setErrorMsg('')
                    setFeedback('')
                    if (t.kind === 'live') {
                      setSelectedApiProjectId(Number(t.id))
                      onSelectProjectId?.(Number(t.id))
                      setChatMode('live')
                    } else {
                      setChatMode('simulasi')
                      onSelectProject?.(String(t.id))
                      if ('msgCount' in t) {
                        onMarkThreadRead?.(String(t.id), t.msgCount)
                      }
                    }
                  }}
                >
                  <span className={t.kind === 'live' ? 'tbc-thread-avatar is-live' : 'tbc-thread-avatar'}>
                    {getInitials(t.title)}
                  </span>
                  <span className="tbc-thread-copy">
                    <strong>{t.title}</strong>
                    <span>{t.subtitle}</span>
                  </span>
                  {t.badge && (
                    <span className={t.kind === 'live' ? 'tbc-thread-badge is-live' : 'tbc-thread-badge'}>
                      {t.badge}
                    </span>
                  )}
                </button>
              ))
            )}
          </div>

          {!isLoggedIn && (
            <div className="tbc-chat-list-foot">
              <Link to="/login" className="tbc-btn tbc-btn-secondary tbc-btn-sm tbc-btn-full">
                Masuk untuk Chat Live
              </Link>
            </div>
          )}
        </aside>

        <section className="tbc-surface tbc-chat-main-col" aria-labelledby="chat-heading">
          <div className="tbc-chat-main-head">
            <div className="tbc-chat-main-peer">
              <span className={usingLiveChat ? 'tbc-thread-avatar is-live' : 'tbc-thread-avatar'}>
                {getInitials(activeHeaderTitle)}
              </span>
              <div>
                <h2 id="chat-heading">{activeHeaderTitle}</h2>
                <p>
                  {usingLiveChat && <span className="tbc-live-dot" aria-hidden="true" />}
                  {activeHeaderSub}
                </p>
              </div>
            </div>

            <div className="tbc-chat-main-actions">
              {usingLiveChat && isCustomerAccount && (
                <button
                  type="button"
                  className="tbc-btn tbc-btn-secondary tbc-btn-sm"
                  onClick={() => setShowInvite((prev) => !prev)}
                >
                  <UserPlus size={14} aria-hidden="true" />
                  Undang
                </button>
              )}
              {isLoggedIn && !isCustomerAccount && (
                <Link to="/freelancer" className="tbc-btn tbc-btn-secondary tbc-btn-sm">
                  Dashboard Freelancer
                </Link>
              )}
            </div>
          </div>

          {showInvite && usingLiveChat && isCustomerAccount && (
            <form className="tbc-chat-invite-bar" onSubmit={(e) => void handleInvite(e)}>
              <select
                className="tbc-switcher-select tbc-live-select flex-1"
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
                ) : availableFreelancers.length === 0 ? (
                  <option value="">Semua freelancer sudah diundang</option>
                ) : (
                  availableFreelancers.map((f) => (
                    <option key={f.user_id} value={f.user_id}>
                      {f.display_name} · {formatRupiah(f.rate)}/fitur
                    </option>
                  ))
                )}
              </select>
              <button
                type="submit"
                className="tbc-btn tbc-btn-primary tbc-btn-sm"
                disabled={!effectiveFreelancerId || inviteFreelancerById.isPending}
              >
                Tambahkan
              </button>
            </form>
          )}

          {usingLiveChat && <AnalysisConsent ai={ai} />}

          <div className="tbc-chat-stream" aria-live="polite">
            {isLoggedIn && apiProjectsQuery.isError ? (
              <p role="alert" className="tbc-notice-err m-0">
                {apiProjectsQuery.error instanceof Error
                  ? apiProjectsQuery.error.message
                  : 'Gagal memuat daftar proyek dari server.'}
              </p>
            ) : usingLiveChat && liveMessagesQuery.isError ? (
              <p role="alert" className="tbc-notice-err m-0">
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
                      <div className="tbc-date-chip" aria-hidden="true">
                        <span>{msg.dateGroup}</span>
                      </div>
                    )}
                    <div className={msg.isSelf ? 'tbc-bubble-row is-out' : 'tbc-bubble-row is-in'}>
                      {!msg.isSelf && (
                        <span className="tbc-msg-avatar" aria-hidden="true">
                          {getInitials(msg.senderName)}
                        </span>
                      )}
                      <div className="tbc-bubble-stack">
                        <div className={msg.isSelf ? 'tbc-bubble is-out' : 'tbc-bubble is-in'}>
                          <p>{msg.text}</p>
                        </div>
                        <span className={msg.isSelf ? 'tbc-bubble-meta is-out' : 'tbc-bubble-meta'}>
                          {msg.timestamp}
                          {msg.isSelf && <CheckCheck size={13} aria-hidden="true" />}
                        </span>
                        {msg.ambiguousPhrases.length > 0 && (
                          <div className="tbc-notice-warn tbc-msg-warn">
                            Kata ambigu: <strong>{msg.ambiguousPhrases.join(', ')}</strong>.
                            Perjelas rincian sebelum disepakati.
                          </div>
                        )}
                      </div>
                    </div>
                    {usingLiveChat && isCustomerAccount && msg.isSelf && (
                      <AnalysisPanel ai={ai} messageId={Number(msg.id)} />
                    )}
                  </div>
                )
              })
            )}
            <div ref={chatEndRef} />
          </div>

          <form className="tbc-chat-pill-composer" onSubmit={(e) => void handleSendChat(e)}>
            <label className="sr-only" htmlFor="chat-composer-input">
              Tulis pesan proyek
            </label>
            <textarea
              id="chat-composer-input"
              rows={1}
              value={composer}
              onChange={(e) => setComposer(e.target.value)}
              onKeyDown={handleComposerKeyDown}
              placeholder="Ketik pesan... (Enter kirim)"
            />
            <button
              type="submit"
              className="tbc-chat-send-btn"
              aria-label="Kirim pesan"
              disabled={sendLiveMessage.isPending}
            >
              <Send size={16} strokeWidth={2.2} aria-hidden="true" />
            </button>
          </form>
        </section>

        <aside className="tbc-surface tbc-chat-info-col" aria-label="Ringkasan proyek dan penawaran">
          <div className="tbc-ci-project">
            <span className="tbc-ms-project-icon" aria-hidden="true">
              <FolderKanban size={18} strokeWidth={2} />
            </span>
            <div className="min-w-0">
              <strong>{project.title}</strong>
              <span>#{project.id}</span>
            </div>
            <span className={isAllDone ? 'tbc-status tbc-status-ok' : 'tbc-status tbc-status-info'}>
              {isAllDone ? 'Selesai' : 'Aktif'}
            </span>
          </div>

          <div className="tbc-ci-section">
            <div className="tbc-mini-prog-top">
              <strong>Progres Proyek</strong>
              <span>
                {doneCount}/{totalMilestones} milestone
              </span>
            </div>
            <div className="tbc-mini-bar" aria-hidden="true">
              <div className="tbc-mini-bar-fill" style={{ width: `${progressPct}%` }} />
            </div>
          </div>

          <div className="tbc-ci-section">
            <strong className="text-[13px] text-[#0f172a]">Milestone</strong>
            <ul className="tbc-ci-milestones">
              {project.milestones.map((m) => {
                const done = m.status === 'Disetujui'
                return (
                  <li key={m.id}>
                    <span className={done ? 'tbc-ci-dot is-done' : 'tbc-ci-dot'} aria-hidden="true">
                      {done && <Check size={10} strokeWidth={3} />}
                    </span>
                    <div>
                      <strong>{m.title}</strong>
                      <span>{m.status}</span>
                    </div>
                  </li>
                )
              })}
            </ul>
          </div>

          <div className="tbc-ci-section tbc-ci-offer">
            <div className="flex items-center justify-between gap-2">
              <strong className="text-[13px] text-[#0f172a]">
                Penawaran Tambahan (v{project.offerVersion})
              </strong>
              <span className={offerLocked ? 'tbc-status tbc-status-ok' : 'tbc-status tbc-status-warn'}>
                {offerLocked ? project.offerStatus : 'Menunggu'}
              </span>
            </div>

            {project.offerItems.length === 0 ? (
              <p className="m-0 text-[12px] text-[#64748b]">Belum ada penawaran tambahan.</p>
            ) : (
              <div className="grid gap-2">
                {project.offerItems.map((item) => (
                  <label key={item.id} className="tbc-ci-offer-item">
                    <input
                      type="checkbox"
                      checked={item.selected}
                      disabled={offerLocked || offerBusy}
                      onChange={(e) => void handleToggleItem(item.id, e.target.checked)}
                      className="h-4 w-4 accent-[#0b63e5]"
                    />
                    <span className="flex-1 min-w-0">
                      <strong>{item.label}</strong>
                      <span>{item.clauseRef}</span>
                    </span>
                    <b className="text-[12px] text-[#0f172a] whitespace-nowrap">
                      {formatRupiah(item.price)}
                    </b>
                  </label>
                ))}
                <div className="flex items-center justify-between border-t border-[#e2eaf6] pt-2 text-[12.5px]">
                  <span className="text-[#475569]">Tambahan ({selectedCount})</span>
                  <strong className="text-[#0f172a]">{formatRupiah(selectedTotal)}</strong>
                </div>
              </div>
            )}

            <div className="grid gap-2 pt-1">
              {!offerLocked && (
                <button
                  type="button"
                  disabled={offerBusy}
                  className="tbc-btn tbc-btn-primary tbc-btn-sm tbc-btn-full"
                  onClick={() => void handleApprove()}
                >
                  {offerBusy ? 'Menyimpan...' : 'Setujui Penawaran'}
                </button>
              )}
              {!offerLocked && (
                <button
                  type="button"
                  disabled={offerBusy}
                  className="tbc-btn tbc-btn-danger tbc-btn-sm tbc-btn-full"
                  onClick={() => void handleReject()}
                >
                  Tolak Penawaran
                </button>
              )}
              <button
                type="button"
                className="tbc-btn tbc-btn-secondary tbc-btn-sm tbc-btn-full"
                onClick={onOpenPdfPreview}
              >
                Pratinjau PDF
              </button>
              {onOpenDetail && (
                <button
                  type="button"
                  className="tbc-btn tbc-btn-secondary tbc-btn-sm tbc-btn-full"
                  onClick={onOpenDetail}
                >
                  <ExternalLink size={14} aria-hidden="true" />
                  Lihat Detail Proyek
                </button>
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}
