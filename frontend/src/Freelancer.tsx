import { AnalysisConsent, AnalysisPanel } from './components/ai/AnalysisPanel'
import { useAnalyses } from './lib/analysisApi'
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  FolderKanban,
  Home,
  MessageSquareText,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  UserCircle2,
  Wallet,
} from 'lucide-react'
import { useAccountAction, useProfile } from './accounts'
import {
  formatChatTime,
  useProjectMessages,
  useSendProjectMessage,
} from './lib/chatApi'
import {
  useCreateOfferItem,
  useDeleteOfferItem,
  useJoinOpenProject,
  useOpenProjects,
  useSubmitMilestoneProof,
  useWorkspaceProjects,
} from './lib/workspaceApi'
import ProjectPdfModal from './components/workspace/ProjectPdfModal'
import RepositoryPanel from './components/workspace/RepositoryPanel'
import AgreementPanel from './components/workspace/AgreementPanel'
import ApplicationsPanel from './components/workspace/ApplicationsPanel'
import MilestoneHistory from './components/workspace/MilestoneHistory'
import { ReviewPanel } from './components/workspace/ReviewPanel'
import { MilestoneTxBadge } from './components/workspace/MilestoneOnChainPanel'
import WalletConnectControl from './components/workspace/WalletConnectControl'
import './customer/customer.css'
import './Freelancer.css'

type Section = 'proyek' | 'cari' | 'chat' | 'pendapatan'
type Category = 'Semua' | 'Company Profile' | 'Landing Page' | 'Web App' | 'Toko Online'

function formatRp(n: number) {
  return 'Rp' + n.toLocaleString('id-ID')
}

export default function Freelancer() {
  const { data: account } = useProfile()
  const accountAction = useAccountAction()
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [section, setSection] = useState<Section>('proyek')
  const flProfile = account?.freelancer
  const displayName = flProfile?.display_name || account?.name || 'Freelancer'

  const [categoryFilter, setCategoryFilter] = useState<Category>('Semua')
  const [selectedProjectId, setSelectedProjectId] = useState<number | null>(null)
  const [proofInputs, setProofInputs] = useState<Record<number, { url: string; note: string }>>({})
  const [proofError, setProofError] = useState('')
  const [proofSuccess, setProofSuccess] = useState('')
  const [joinError, setJoinError] = useState('')
  const [joinSuccess, setJoinSuccess] = useState('')
  const [busyJoinId, setBusyJoinId] = useState<number | null>(null)
  const [busyMilestoneId, setBusyMilestoneId] = useState<number | null>(null)
  const [chatInput, setChatInput] = useState('')
  const [chatError, setChatError] = useState('')
  const [offerLabel, setOfferLabel] = useState('')
  const [offerClause, setOfferClause] = useState('Klausul 2')
  const [offerReason, setOfferReason] = useState('')
  const [offerPrice, setOfferPrice] = useState('')
  const [offerError, setOfferError] = useState('')
  const [offerFeedback, setOfferFeedback] = useState('')
  const [pdfOpen, setPdfOpen] = useState(false)

  const workspaceProjectsQuery = useWorkspaceProjects(Boolean(account))
  const openProjectsQuery = useOpenProjects(Boolean(account), categoryFilter)
  const joinProjectMut = useJoinOpenProject()
  const submitProofMut = useSubmitMilestoneProof()
  const createOfferMut = useCreateOfferItem()
  const deleteOfferMut = useDeleteOfferItem()

  const projects = useMemo(
    () => workspaceProjectsQuery.data ?? [],
    [workspaceProjectsQuery.data],
  )
  const openProjects = useMemo(
    () => openProjectsQuery.data ?? [],
    [openProjectsQuery.data],
  )

  const activeProject = useMemo(() => {
    if (projects.length === 0) return null
    if (selectedProjectId !== null) {
      return projects.find((p) => p.id === selectedProjectId) ?? projects[0]
    }
    return projects[0]
  }, [projects, selectedProjectId])

  const resolvedApiProjectId = activeProject?.id ?? null
  const ai = useAnalyses(section === 'chat' ? resolvedApiProjectId : null)
  const liveMessagesQuery = useProjectMessages(resolvedApiProjectId)
  const sendLiveMessage = useSendProjectMessage()
  const chatEndRef = useRef<HTMLDivElement>(null)
  const displayedMessageCount = liveMessagesQuery.data?.length ?? 0

  useEffect(() => {
    document.title = 'Workspace Freelancer | TrustBridge'
  }, [])

  useEffect(() => {
    if (section === 'chat') {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
    }
  }, [section, displayedMessageCount, resolvedApiProjectId])

  async function handleSubmitProof(e: FormEvent, milestoneId: number) {
    e.preventDefault()
    if (!activeProject) return
    const current = proofInputs[milestoneId] ?? { url: '', note: '' }
    const url = current.url.trim()
    if (!url) return
    setProofError('')
    setProofSuccess('')
    setBusyMilestoneId(milestoneId)
    try {
      const result = await submitProofMut.mutateAsync({
        projectId: activeProject.id,
        milestoneId,
        evidenceUrl: url,
        evidenceNote: current.note.trim(),
      })
      setProofInputs((prev) => {
        const next = { ...prev }
        delete next[milestoneId]
        return next
      })
      setProofSuccess(result.checkpoint_status === 'failed'
        ? 'Bukti terkirim. Checkpoint gagal diperiksa, pastikan repository tetap publik.'
        : 'Bukti hasil kerja terkirim dan menunggu tinjauan pelanggan.')
    } catch (err) {
      setProofError(err instanceof Error ? err.message : 'Gagal mengirim bukti hasil.')
    } finally {
      setBusyMilestoneId(null)
    }
  }

  async function sendMessage(e: FormEvent) {
    e.preventDefault()
    if (resolvedApiProjectId === null) return
    const body = chatInput.trim()
    if (!body) return
    setChatError('')
    try {
      await sendLiveMessage.mutateAsync({ projectId: resolvedApiProjectId, body })
      setChatInput('')
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Gagal mengirim pesan.')
    }
  }

  async function handleTakeProject(projectId: number, projectName: string) {
    setJoinError('')
    setJoinSuccess('')
    setBusyJoinId(projectId)
    try {
      await joinProjectMut.mutateAsync(projectId)
      setSelectedProjectId(projectId)
      setJoinSuccess(`Lamaran untuk proyek "${projectName}" terkirim. Tunggu pelanggan memilih freelancer.`)
      setSection('proyek')
    } catch (err) {
      setJoinError(err instanceof Error ? err.message : 'Gagal mengajukan lamaran.')
    } finally {
      setBusyJoinId(null)
    }
  }

  async function handleAddOffer(
    preset?: { label: string; clauseRef: string; reason: string; price: number },
  ) {
    if (!activeProject) return
    const label = (preset?.label ?? offerLabel).trim()
    const clause_ref = (preset?.clauseRef ?? offerClause).trim() || 'Klausul 2'
    const reason = (preset?.reason ?? offerReason).trim()
    const digits = offerPrice.replace(/\D/g, '')
    const price = preset?.price ?? (digits ? Number(digits) : 0)
    if (!label || price <= 0) {
      setOfferError('Isi nama fitur tambahan dan harga lebih dari Rp0.')
      return
    }
    setOfferError('')
    setOfferFeedback('')
    try {
      await createOfferMut.mutateAsync({
        projectId: activeProject.id,
        label,
        clause_ref,
        reason,
        price,
      })
      if (!preset) {
        setOfferLabel('')
        setOfferReason('')
        setOfferPrice('')
      }
      setOfferFeedback(`Item "${label}" ditambahkan dan tersinkronisasi ke halaman pelanggan.`)
    } catch (err) {
      setOfferError(err instanceof Error ? err.message : 'Gagal menambahkan fitur.')
    }
  }

  async function handleDeleteOffer(offerId: number) {
    if (!activeProject) return
    setOfferError('')
    setOfferFeedback('')
    try {
      await deleteOfferMut.mutateAsync({ projectId: activeProject.id, offerId })
      setOfferFeedback('Item penawaran dihapus.')
    } catch (err) {
      setOfferError(err instanceof Error ? err.message : 'Gagal menghapus item.')
    }
  }

  const allMilestones = projects.flatMap((p) => p.milestones)
  const totalReleased = allMilestones
    .filter((m) => m.status === 'Disetujui')
    .reduce((sum, m) => sum + m.amount, 0)
  const totalEscrow = allMilestones
    .filter((m) => m.status !== 'Disetujui' && m.status !== 'Menunggu pendanaan')
    .reduce((sum, m) => sum + m.amount, 0)

  if (!flProfile) return null

  const doneCount = activeProject
    ? activeProject.milestones.filter((m) => m.status === 'Disetujui').length
    : 0
  const milestoneCount = activeProject?.milestones.length ?? 0
  const progressPct = milestoneCount > 0 ? Math.round((doneCount / milestoneCount) * 100) : 0
  const remainingRevisions = activeProject
    ? Math.max(0, activeProject.revision_quota - activeProject.revisions_used)
    : 0

  return (
    <div className={sidebarOpen ? 'tbc-app fl-ocean' : 'tbc-app fl-ocean tbc-sidebar-collapsed'}>
      <aside className="tbc-rail" aria-label="Menu workspace freelancer">
        <div className="tbc-brand-row">
          <Link to="/" className="tbc-brand" title="TrustBridge Beranda">
            {sidebarOpen ? (
              <>trust<span>bridge</span></>
            ) : (
              <>t<span>b</span></>
            )}
          </Link>
          <button
            type="button"
            className="tbc-sidebar-toggle"
            aria-label={sidebarOpen ? 'Ciutkan sidebar' : 'Perluas sidebar'}
            aria-expanded={sidebarOpen}
            onClick={() => setSidebarOpen((prev) => !prev)}
          >
            {sidebarOpen ? <PanelLeftClose size={17} strokeWidth={2} /> : <PanelLeftOpen size={17} strokeWidth={2} />}
          </button>
        </div>

        <nav className="tbc-nav" aria-label="Menu utama freelancer">
          <button type="button" className={section === 'proyek' ? 'tbc-nav-item is-active' : 'tbc-nav-item'} onClick={() => setSection('proyek')}>
            <span className="tbc-nav-main">
              <FolderKanban size={18} strokeWidth={1.9} className="tbc-nav-icon" />
              <span className="tbc-nav-text">Proyek Saya</span>
            </span>
            <span className="tbc-nav-count is-neutral">{projects.length}</span>
          </button>
          <button type="button" className={section === 'cari' ? 'tbc-nav-item is-active' : 'tbc-nav-item'} onClick={() => setSection('cari')}>
            <span className="tbc-nav-main">
              <Search size={18} strokeWidth={1.9} className="tbc-nav-icon" />
              <span className="tbc-nav-text">Cari Proyek</span>
            </span>
          </button>

          <div className="tbc-nav-divider" aria-hidden="true" />

          <div className="tbc-project-switcher">
            <label htmlFor="fl-active-project" className="tbc-switcher-label">Proyek aktif</label>
            <select
              id="fl-active-project"
              className="tbc-switcher-select"
              disabled={projects.length === 0}
              value={resolvedApiProjectId ?? ''}
              onChange={(e) => {
                setSelectedProjectId(Number(e.target.value))
              }}
            >
              {projects.length === 0 ? (
                <option value="">Belum ada proyek</option>
              ) : (
                projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    #{p.id} · {p.name}
                  </option>
                ))
              )}
            </select>
          </div>

          <button type="button" className={section === 'chat' ? 'tbc-nav-item is-active' : 'tbc-nav-item'} onClick={() => setSection('chat')}>
            <span className="tbc-nav-main">
              <MessageSquareText size={18} strokeWidth={1.9} className="tbc-nav-icon" />
              <span className="tbc-nav-text">Chat Pelanggan</span>
            </span>
            <span className="tbc-nav-count">{displayedMessageCount}</span>
          </button>
          <button type="button" className={section === 'pendapatan' ? 'tbc-nav-item is-active' : 'tbc-nav-item'} onClick={() => setSection('pendapatan')}>
            <span className="tbc-nav-main">
              <Wallet size={18} strokeWidth={1.9} className="tbc-nav-icon" />
              <span className="tbc-nav-text">Pendapatan Simulasi</span>
            </span>
          </button>
        </nav>

        <div className="tbc-rail-foot">
          <Link to="/freelancer/profil" className="tbc-foot-link">
            <UserCircle2 size={16} strokeWidth={1.9} />
            <span>Edit profil jasa</span>
          </Link>
          <Link to="/" className="tbc-foot-link">
            <Home size={16} strokeWidth={1.9} />
            <span>Kembali ke beranda</span>
          </Link>
          {account && (
            <button type="button" className="tbc-foot-link" onClick={() => accountAction.mutate({ type: 'logout' })}>
              <UserCircle2 size={16} strokeWidth={1.9} />
              <span>Keluar ({account.name})</span>
            </button>
          )}
        </div>
      </aside>

      <div className="tbc-main">
        <header className="tbc-topbar">
          <div className="tbc-topbar-left">
            <span className="fl-live-pill is-live">Live</span>
            <span className="tbc-topbar-note">
              {`Terhubung sebagai ${displayName} · Tarif ${formatRp(flProfile.rate)} / fitur`}
            </span>
          </div>
          <div className="tbc-topbar-actions flex flex-wrap items-center gap-2">
            <WalletConnectControl enabled={Boolean(account)} roleHint="freelancer" />
            <Link to="/freelancer/profil" className="tbc-btn tbc-btn-secondary">
              Profil Jasa
            </Link>
          </div>
        </header>

        <main className="tbc-content">
          {section === 'proyek' && (
            <>
              <ApplicationsPanel />
              {joinSuccess && <p role="status" className="tbc-notice-ok">{joinSuccess}</p>}
              {proofSuccess && <p role="status" className="tbc-notice-ok">{proofSuccess}</p>}
              {proofError && <p role="alert" className="fl-error-banner">{proofError}</p>}

              {workspaceProjectsQuery.isPending ? (
                <section className="fl-card">
                  <p role="status" className="fl-sub">Memuat daftar proyek dari server...</p>
                </section>
              ) : workspaceProjectsQuery.isError ? (
                <section className="fl-card">
                  <p role="alert" className="fl-error-banner">
                    {workspaceProjectsQuery.error instanceof Error
                      ? workspaceProjectsQuery.error.message
                      : 'Gagal memuat proyek dari server.'}
                  </p>
                  <button
                    type="button"
                    className="tbc-btn tbc-btn-secondary"
                    onClick={() => void workspaceProjectsQuery.refetch()}
                  >
                    Coba lagi
                  </button>
                </section>
              ) : !activeProject ? (
                <div className="grid gap-4">
                  <div className="fl-earn-grid">
                    <div className="fl-earn-box">
                      <span>Proyek Aktif</span>
                      <strong>0</strong>
                    </div>
                    <div className="fl-earn-box">
                      <span>Tertahan di Escrow</span>
                      <strong>{formatRp(totalEscrow)}</strong>
                    </div>
                    <div className="fl-earn-box">
                      <span>Dana Dilepas</span>
                      <strong>{formatRp(totalReleased)}</strong>
                    </div>
                  </div>
                  <section className="fl-card">
                    <h1>Belum ada proyek aktif</h1>
                    <p className="fl-sub">
                      Belum ada proyek yang terhubung ke akun Anda. Ambil proyek terbuka atau tunggu undangan dari pelanggan.
                    </p>
                    <div>
                      <button
                        type="button"
                        className="tbc-btn tbc-btn-primary"
                        onClick={() => setSection('cari')}
                      >
                        Cari Proyek Terbuka
                      </button>
                    </div>
                  </section>
                </div>
              ) : (
                <>
                  <div className="fl-project-tabs">
                    {projects.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        className={p.id === activeProject.id ? 'active' : ''}
                        onClick={() => setSelectedProjectId(p.id)}
                      >
                        #{p.id} · {p.name}
                      </button>
                    ))}
                  </div>

                  <section className="fl-card">
                    <div className="fl-stepper" aria-label="Tahap proyek">
                      {['Kesepakatan', 'Didanai', 'Pengerjaan', 'Tinjauan Klien', 'Selesai'].map((step, idx) => {
                        const activeStep =
                          milestoneCount > 0 && doneCount === milestoneCount
                            ? 4
                            : activeProject.milestones.some((m) => m.status === 'Menunggu tinjauan')
                              ? 3
                              : activeProject.milestones.some((m) => m.status === 'Didanai (testnet)' || m.status === 'Didanai (simulasi)' || m.status === 'Perlu revisi')
                                ? 2
                                : 1
                        return (
                          <div key={step} className={`fl-step ${idx < activeStep ? 'done' : idx === activeStep ? 'active' : ''}`}>
                            <span className="fl-step-dot">{idx < activeStep ? '✓' : idx + 1}</span>
                            <span className="fl-step-label">{step}</span>
                          </div>
                        )
                      })}
                    </div>
                    <small>
                      Klien: {activeProject.client_name} · Tenggat: {activeProject.deadline} · {activeProject.agreement_version}
                    </small>
                    <h1>{activeProject.name}</h1>
                    <p className="fl-meta">
                      Nilai: <strong>{formatRp(activeProject.budget + activeProject.approved_addon_value)}</strong>
                      {activeProject.approved_addon_value > 0 && (
                        <span> (Awal {formatRp(activeProject.budget)} + Tambahan {formatRp(activeProject.approved_addon_value)})</span>
                      )}
                      {' '}· Sisa Revisi: <strong>{remainingRevisions}/{activeProject.revision_quota}</strong>
                    </p>

                    <div className="fl-progress-wrap">
                      <small>
                        Progres Milestone: {milestoneCount > 0 ? `${doneCount}/${milestoneCount} Disetujui (${progressPct}%)` : 'Belum ada milestone'}
                      </small>
                      <div className="fl-progress-bar">
                        <div className="fl-progress-fill" style={{ width: `${progressPct}%` }} />
                      </div>
                    </div>

                    <div className="fl-list">
                      {milestoneCount === 0 ? (
                        <p className="fl-sub">Proyek ini belum memiliki rincian milestone.</p>
                      ) : (
                        activeProject.milestones.map((m, idx) => {
                          const canSubmit = m.status === 'Didanai (testnet)' || m.status === 'Didanai (simulasi)' || m.status === 'Perlu revisi'
                          const draft = proofInputs[m.id] ?? { url: m.evidence_url, note: m.evidence_note }
                          const isBusy = busyMilestoneId === m.id

                          return (
                            <div key={m.id} className="fl-item">
                              <div className="fl-item-head">
                                <div>
                                  <strong>{idx + 1}. {m.title}</strong>
                                  <span> ({formatRp(m.amount)})</span>
                                </div>
                                <span className="fl-pill">{m.status}</span>
                              </div>
                              {m.deliverable && <small>{m.deliverable}</small>}
                              {m.evidence_url && (
                                <small>
                                  Bukti:{' '}
                                  <a href={m.evidence_url} target="_blank" rel="noreferrer" className="underline">
                                    {m.evidence_url}
                                  </a>
                                </small>
                              )}
                              {m.client_feedback && (
                                <small><strong>Catatan klien:</strong> {m.client_feedback}</small>
                              )}
                              <MilestoneTxBadge
                                txHash={m.tx_hash}
                                chainId={m.chain_id}
                                walletAddress={m.wallet_address}
                              />
                              <ReviewPanel path={'/api/projects/'+activeProject.id+'/milestones/'+m.id} upload={canSubmit}/>
                              <MilestoneHistory projectId={activeProject.id} milestoneId={m.id} />
                              {canSubmit && (
                                <form className="fl-inline-form" onSubmit={(e) => void handleSubmitProof(e, m.id)}>
                                  <input
                                    type="url"
                                    aria-label={`Tautan bukti untuk ${m.title}`}
                                    placeholder="https://contoh-bukti-hasil.com"
                                    value={draft.url}
                                    onChange={(e) =>
                                      setProofInputs((prev) => ({
                                        ...prev,
                                        [m.id]: { url: e.target.value, note: draft.note },
                                      }))
                                    }
                                    required
                                  />
                                  <input
                                    type="text"
                                    aria-label={`Catatan bukti untuk ${m.title}`}
                                    placeholder="Catatan singkat (opsional)"
                                    value={draft.note}
                                    onChange={(e) =>
                                      setProofInputs((prev) => ({
                                        ...prev,
                                        [m.id]: { url: draft.url, note: e.target.value },
                                      }))
                                    }
                                  />
                                  <button type="submit" disabled={isBusy}>
                                    {isBusy ? 'Mengirim...' : 'Kirim Bukti'}
                                  </button>
                                </form>
                              )}
                            </div>
                          )
                        })
                      )}
                    </div>

                    {account && <AgreementPanel projectId={activeProject.id} userId={account.id} milestones={activeProject.milestones} />}
                    <RepositoryPanel projectId={activeProject.id} editable />
                  </section>
                </>
              )}
            </>
          )}

          {section === 'cari' && (
            <section className="fl-card">
              <h2>Cari Proyek Terbuka</h2>
              <div className="fl-filter-row" role="group" aria-label="Filter kategori proyek">
                {(['Semua', 'Company Profile', 'Landing Page', 'Web App', 'Toko Online'] as Category[]).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    className={categoryFilter === cat ? 'active' : ''}
                    onClick={() => setCategoryFilter(cat)}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              {joinError && <p role="alert" className="fl-error-banner">{joinError}</p>}

              {openProjectsQuery.isPending ? (
                <p role="status" className="fl-sub">Memuat daftar proyek terbuka...</p>
              ) : openProjectsQuery.isError ? (
                <div className="fl-card">
                  <p role="alert" className="fl-error-banner">
                    {openProjectsQuery.error instanceof Error
                      ? openProjectsQuery.error.message
                      : 'Gagal memuat proyek terbuka.'}
                  </p>
                  <button
                    type="button"
                    className="tbc-btn tbc-btn-secondary"
                    onClick={() => void openProjectsQuery.refetch()}
                  >
                    Coba lagi
                  </button>
                </div>
              ) : (
                <div className="fl-open-grid">
                  {openProjects.map((op) => (
                    <article key={op.id} className="fl-open-card">
                      <span className="fl-cat-badge">{op.category}</span>
                      <h3>{op.name}</h3>
                      <small>Klien: {op.client_name} · Tenggat: {op.deadline}</small>
                      <p>{op.scope || 'Ruang lingkup akan dirinci bersama klien melalui chat proyek.'}</p>
                      <strong>{formatRp(op.budget)} · Jatah {op.revision_quota}x revisi</strong>
                      <button
                        type="button"
                        disabled={busyJoinId === op.id}
                        onClick={() => void handleTakeProject(op.id, op.name)}
                      >
                        {busyJoinId === op.id ? 'Mengirim...' : 'Ajukan Lamaran'}
                      </button>
                    </article>
                  ))}
                  {openProjects.length === 0 && (
                    <p className="fl-sub">Belum ada proyek terbuka untuk kategori ini.</p>
                  )}
                </div>
              )}
            </section>
          )}

          {section === 'chat' && (
            <div className="fl-chat-layout">
              <section className="fl-card fl-chat-main">
                <div className="fl-chat-head">
                  <div className="fl-chat-title-group">
                    <h2>{resolvedApiProjectId !== null ? `Chat Proyek (#${resolvedApiProjectId})` : 'Chat Proyek'}</h2>
                    <span className="fl-live-pill is-live">
                      {liveMessagesQuery.transportMode === 'realtime'
                        ? 'Realtime'
                        : liveMessagesQuery.transportMode === 'connecting'
                          ? 'Menghubungkan...'
                          : 'Live (Polling)'}
                    </span>
                  </div>
                  <select
                    aria-label="Pilih proyek chat server"
                    disabled={projects.length === 0}
                    value={resolvedApiProjectId ?? ''}
                    onChange={(e) => {
                      setSelectedProjectId(Number(e.target.value))
                    }}
                  >
                    {projects.length === 0 ? (
                      <option value="">Belum ada proyek</option>
                    ) : (
                      projects.map((p) => (
                        <option key={p.id} value={p.id}>#{p.id} · {p.name}</option>
                      ))
                    )}
                  </select>
                </div>

                {chatError && <p role="alert" className="fl-error-banner">{chatError}</p>}
                {workspaceProjectsQuery.isError && (
                  <p role="alert" className="fl-error-banner">
                    {workspaceProjectsQuery.error instanceof Error
                      ? workspaceProjectsQuery.error.message
                      : 'Gagal memuat proyek dari server.'}
                  </p>
                )}

                <AnalysisConsent ai={ai} />
                <div className="fl-chat-box" aria-live="polite">
                  {resolvedApiProjectId === null ? (
                    <p className="fl-sub">Ambil proyek atau tunggu undangan pelanggan untuk memulai percakapan.</p>
                  ) : liveMessagesQuery.isError ? (
                    <p role="alert" className="fl-error-banner">
                      {liveMessagesQuery.error instanceof Error
                        ? liveMessagesQuery.error.message
                        : 'Gagal memuat pesan dari server.'}
                    </p>
                  ) : liveMessagesQuery.isPending ? (
                    <p className="fl-sub">Memuat pesan dari server...</p>
                  ) : (liveMessagesQuery.data ?? []).length === 0 ? (
                    <p className="fl-sub">Belum ada pesan pada proyek ini. Tulis pesan pertama di bawah.</p>
                  ) : (
                    (liveMessagesQuery.data ?? []).map((msg) => {
                      const isSelf = msg.sender_id === account?.id
                      return (
                        <div key={msg.id} className={`fl-msg ${isSelf ? 'freelancer' : 'klien'}`}>
                          <p>{msg.body}</p>
                          <div className="fl-msg-foot">
                            <small>{isSelf ? `${msg.sender_name} (Anda)` : msg.sender_name} · {formatChatTime(msg.created_at)}</small>
                          </div>
                          {msg.sender_role === 'Pelanggan biasa' && <AnalysisPanel ai={ai} messageId={msg.id} />}
                        </div>
                      )
                    })
                  )}
                  <div ref={chatEndRef} />
                </div>

                <form className="fl-inline-form" onSubmit={(e) => void sendMessage(e)}>
                  <input
                    aria-label="Tulis balasan ke pelanggan"
                    placeholder="Tulis balasan ke pelanggan..."
                    disabled={resolvedApiProjectId === null}
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    required
                  />
                  <button type="submit" disabled={resolvedApiProjectId === null || sendLiveMessage.isPending}>
                    {sendLiveMessage.isPending ? 'Mengirim...' : 'Kirim'}
                  </button>
                </form>
              </section>

              <aside className="fl-card fl-ai-panel" aria-label="Penawaran freelancer">
                <div className="fl-offer-box">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4>Penawaran Tambahan {activeProject ? `(v${activeProject.offer_version})` : ''}</h4>
                    {activeProject && (
                      <span className="fl-pill">{activeProject.offer_status}</span>
                    )}
                  </div>
                  <p className="fl-sub">
                    Tarif dasar Anda: <strong>{formatRp(flProfile.rate)}</strong> / fitur. Tersinkronisasi langsung dengan Chat &amp; Penawaran pelanggan.
                  </p>

                  {offerFeedback && <p role="status" className="tbc-notice-ok">{offerFeedback}</p>}
                  {offerError && <p role="alert" className="fl-error-banner">{offerError}</p>}

                  {!activeProject ? (
                    <p className="fl-sub">Pilih atau ambil proyek terlebih dahulu untuk menyusun penawaran tambahan.</p>
                  ) : (
                    <>
                      {activeProject.offer_items.length === 0 ? (
                        <p className="fl-sub">Belum ada item penawaran tambahan pada proyek ini.</p>
                      ) : (
                        activeProject.offer_items.map((item) => {
                          const canDelete =
                            activeProject.offer_status === 'Menunggu persetujuan Anda' ||
                            activeProject.offer_status === 'Belum ada penawaran'
                          return (
                            <div key={item.id} className="fl-offer-row">
                              <div>
                                <span>{item.label}</span>
                                <small className="block text-[11.5px] text-[#475569]">
                                  {item.clause_ref} · {item.selected ? 'Dipilih klien' : 'Tidak dipilih'}
                                </small>
                              </div>
                              <div className="flex items-center gap-2">
                                <strong>{formatRp(item.price)}</strong>
                                {canDelete && (
                                  <button
                                    type="button"
                                    className="fl-ai-close"
                                    disabled={deleteOfferMut.isPending}
                                    onClick={() => void handleDeleteOffer(item.id)}
                                  >
                                    Hapus
                                  </button>
                                )}
                              </div>
                            </div>
                          )
                        })
                      )}

                      <div className="fl-offer-total">
                        <span>Total terpilih ({activeProject.offer_items.filter((i) => i.selected).length} fitur)</span>
                        <strong>
                          {formatRp(
                            activeProject.offer_items
                              .filter((i) => i.selected)
                              .reduce((sum, i) => sum + i.price, 0),
                          )}
                        </strong>
                      </div>

                      <div className="flex flex-wrap gap-1.5 pt-2">
                        <button
                          type="button"
                          className="tbc-btn tbc-btn-secondary"
                          disabled={createOfferMut.isPending}
                          onClick={() =>
                            void handleAddOffer({
                              label: 'Dashboard Admin',
                              clauseRef: 'Klausul 2',
                              reason: 'Modul admin di luar ruang lingkup awal.',
                              price: flProfile.rate,
                            })
                          }
                        >
                          + Dashboard Admin ({formatRp(flProfile.rate)})
                        </button>
                        <button
                          type="button"
                          className="tbc-btn tbc-btn-secondary"
                          disabled={createOfferMut.isPending}
                          onClick={() =>
                            void handleAddOffer({
                              label: 'Pembayaran Online',
                              clauseRef: 'Klausul 2',
                              reason: 'Integrasi gateway pembayaran di luar paket awal.',
                              price: Math.round(flProfile.rate * 1.5),
                            })
                          }
                        >
                          + Pembayaran ({formatRp(Math.round(flProfile.rate * 1.5))})
                        </button>
                      </div>

                      <form
                        className="grid gap-2 pt-3"
                        onSubmit={(e) => {
                          e.preventDefault()
                          void handleAddOffer()
                        }}
                      >
                        <input
                          className="tbc-input"
                          aria-label="Nama fitur tambahan"
                          placeholder="Nama fitur tambahan..."
                          value={offerLabel}
                          onChange={(e) => setOfferLabel(e.target.value)}
                          maxLength={160}
                        />
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            className="tbc-input"
                            aria-label="Rujukan klausul"
                            placeholder="Klausul 2"
                            value={offerClause}
                            onChange={(e) => setOfferClause(e.target.value)}
                            maxLength={40}
                          />
                          <input
                            className="tbc-input"
                            aria-label="Harga tambahan dalam rupiah"
                            inputMode="numeric"
                            placeholder={`Harga (mis. ${flProfile.rate})`}
                            value={offerPrice}
                            onChange={(e) => setOfferPrice(e.target.value)}
                          />
                        </div>
                        <input
                          className="tbc-input"
                          aria-label="Alasan singkat"
                          placeholder="Alasan / rujukan singkat (opsional)"
                          value={offerReason}
                          onChange={(e) => setOfferReason(e.target.value)}
                          maxLength={500}
                        />
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="submit"
                            className="tbc-btn tbc-btn-cobalt"
                            disabled={createOfferMut.isPending}
                          >
                            {createOfferMut.isPending ? 'Menyimpan...' : 'Tambah ke penawaran'}
                          </button>
                          <button
                            type="button"
                            className="tbc-btn tbc-btn-secondary"
                            onClick={() => setPdfOpen(true)}
                          >
                            Pratinjau PDF
                          </button>
                        </div>
                      </form>
                    </>
                  )}
                </div>
              </aside>
            </div>
          )}

          {section === 'pendapatan' && (
            <section className="fl-card">
              <h2>Ringkasan Pendapatan Simulasi</h2>
              <p className="fl-sub">
                Dihitung langsung dari milestone proyek aktif akun Anda (bukan dana riil). Untuk menerima pencairan mUSDC testnet dari klien lewat smart contract <code>release()</code>, pastikan tombol <strong>Hubungkan Wallet</strong> di kanan atas sudah terhubung ke akun MetaMask Base Sepolia Anda.
              </p>
              <div className="fl-earn-grid">
                <div className="fl-earn-box"><span>Dana Dilepas (Disetujui)</span><strong>{formatRp(totalReleased)}</strong></div>
                <div className="fl-earn-box"><span>Tertahan di Escrow Simulasi</span><strong>{formatRp(totalEscrow)}</strong></div>
              </div>
            </section>
          )}
        </main>
      </div>

      {pdfOpen && activeProject && (
        <ProjectPdfModal project={activeProject} onClose={() => setPdfOpen(false)} />
      )}
    </div>
  )
}
