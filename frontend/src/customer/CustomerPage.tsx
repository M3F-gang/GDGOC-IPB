import { useEffect, useState } from 'react'
import {
  CheckSquare,
  FileCheck2,
  FilePlus2,
  FolderKanban,
  Home,
  MessageSquareText,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  ScanEye,
  User,
  UserCircle2,
  UserSearch,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import {
  answerFromProgressNotes,
  calculateSelectedOfferTotal,
  createProjectFromDraft,
  detectAmbiguousPhrases,
  formatRupiah,
  INITIAL_WORKSPACE_STATE,
} from './data'
import CandidateFinderTab from './components/CandidateFinderTab'
import ChatOfferTab from './components/ChatOfferTab'
import CustomerProfileTab from './components/CustomerProfileTab'
import NewProjectTab from './components/NewProjectTab'
import ObserverPageTab from './components/ObserverPageTab'
import ProjectApprovalTab from './components/ProjectApprovalTab'
import ProjectsListTab from './components/ProjectsListTab'
import type {
  CustomerProfile,
  CustomerProjectState,
  CustomerTab,
  CustomerWorkspaceState,
} from './types'
import './customer.css'

const STORAGE_KEY = 'trustbridge-customer-workspace-v2'
const NOTICE_KEY = 'trustbridge-customer-ai-notice-seen'
const SIDEBAR_KEY = 'trustbridge-customer-sidebar-open'

type NavEntry = {
  id: CustomerTab
  label: string
  subtitle: string
  icon: typeof MessageSquareText
}

const GLOBAL_NAV: NavEntry[] = [
  {
    id: 'daftar',
    label: 'Proyek Saya',
    subtitle: 'Kelola seluruh proyek aktif dan selesai milik Anda dalam satu daftar.',
    icon: FolderKanban,
  },
  {
    id: 'kandidat',
    label: 'Cari Kandidat',
    subtitle: 'Cocokkan kebutuhan website dengan profil fiktif beserta alasannya.',
    icon: UserSearch,
  },
  {
    id: 'buat',
    label: 'Buat Proyek',
    subtitle: 'Susun ruang lingkup awal, anggaran, dan batas revisi sebelum deal.',
    icon: FilePlus2,
  },
  {
    id: 'profil',
    label: 'Profil Saya',
    subtitle: 'Kelola informasi kontak dan preferensi proyek Anda.',
    icon: User,
  },
]

const PROJECT_NAV: NavEntry[] = [
  {
    id: 'chat',
    label: 'Chat & Penawaran',
    subtitle: 'Diskusikan permintaan dan pilih fitur tambahan sebelum biaya berubah.',
    icon: MessageSquareText,
  },
  {
    id: 'proyek',
    label: 'Milestone & Persetujuan',
    subtitle: 'Periksa bukti hasil kerja, setujui milestone, atau catat revisi.',
    icon: CheckSquare,
  },
  {
    id: 'pengamat',
    label: 'Pengamat Klien',
    subtitle: 'Ringkasan progres dalam bahasa awam berdasarkan catatan resmi.',
    icon: ScanEye,
  },
]

const ALL_NAV = [...GLOBAL_NAV, ...PROJECT_NAV]

function loadInitialWorkspace(): CustomerWorkspaceState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return INITIAL_WORKSPACE_STATE
    const parsed = JSON.parse(raw) as Partial<CustomerWorkspaceState>
    if (!parsed.projects || parsed.projects.length === 0) return INITIAL_WORKSPACE_STATE
    const validActive = parsed.projects.some((p) => p.id === parsed.activeProjectId)
      ? parsed.activeProjectId!
      : parsed.projects[0].id
    return {
      activeProjectId: validActive,
      projects: parsed.projects,
      candidates: parsed.candidates ?? INITIAL_WORKSPACE_STATE.candidates,
      profile: {
        ...INITIAL_WORKSPACE_STATE.profile,
        ...(parsed.profile ?? {}),
      },
    }
  } catch {
    return INITIAL_WORKSPACE_STATE
  }
}

function formatNowShort(): string {
  const now = new Date()
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
}

export default function CustomerPage() {
  const [activeTab, setActiveTab] = useState<CustomerTab>('daftar')
  const [workspace, setWorkspace] = useState<CustomerWorkspaceState>(loadInitialWorkspace)
  const [pdfOpen, setPdfOpen] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(() => {
    try {
      return window.localStorage.getItem(SIDEBAR_KEY) !== '0'
    } catch {
      return true
    }
  })
  const [noticeOpen, setNoticeOpen] = useState(() => {
    try {
      return window.localStorage.getItem(NOTICE_KEY) !== '1'
    } catch {
      return true
    }
  })

  useEffect(() => {
    document.title = 'Workspace Pelanggan | TrustBridge'
  }, [])

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(workspace))
    } catch {
      // Abaikan jika localStorage diblokir browser.
    }
  }, [workspace])

  useEffect(() => {
    if (!pdfOpen && !noticeOpen) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      if (pdfOpen) setPdfOpen(false)
      else if (noticeOpen) dismissNotice()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [pdfOpen, noticeOpen])

  function dismissNotice() {
    setNoticeOpen(false)
    try {
      window.localStorage.setItem(NOTICE_KEY, '1')
    } catch {
      // Abaikan jika localStorage diblokir browser.
    }
  }

  function toggleSidebar() {
    setSidebarOpen((prev) => {
      const next = !prev
      try {
        window.localStorage.setItem(SIDEBAR_KEY, next ? '1' : '0')
      } catch {
        // Abaikan jika localStorage diblokir browser.
      }
      return next
    })
  }

  const activeProjectRaw =
    workspace.projects.find((p) => p.id === workspace.activeProjectId) ??
    workspace.projects[0]

  const project: CustomerProjectState = {
    ...activeProjectRaw,
    candidates: workspace.candidates,
    profile: workspace.profile,
  }

  function updateActiveProject(updater: (prev: CustomerProjectState) => CustomerProjectState) {
    setWorkspace((prev) => ({
      ...prev,
      projects: prev.projects.map((p) =>
        p.id === prev.activeProjectId ? updater(p) : p,
      ),
    }))
  }

  const totalApprovedValue = project.baseValue + project.approvedAddonValue
  const remainingRevisions = Math.max(0, project.revisionQuota - project.revisionsUsed)
  const selectedOfferTotal = calculateSelectedOfferTotal(project.offerItems)
  const pendingReviewCount = project.milestones.filter((m) => m.status === 'Menunggu tinjauan').length
  const pendingOfferCount =
    project.offerStatus === 'Menunggu persetujuan Anda' ? project.offerItems.length : 0
  const isProjectScopedTab = PROJECT_NAV.some((item) => item.id === activeTab)
  const currentNav = ALL_NAV.find((n) => n.id === activeTab) ?? GLOBAL_NAV[0]

  function handleSelectProject(projectId: string) {
    setWorkspace((prev) => ({ ...prev, activeProjectId: projectId }))
    if (!isProjectScopedTab) setActiveTab('proyek')
  }

  function handleFundMilestone(milestoneId: string) {
    updateActiveProject((prev) => {
      const target = prev.milestones.find((m) => m.id === milestoneId)
      return {
        ...prev,
        milestones: prev.milestones.map((m) =>
          m.id === milestoneId ? { ...m, status: 'Didanai (simulasi)' } : m,
        ),
        approvals: [
          ...prev.approvals,
          {
            id: 'a-' + Date.now(),
            version: prev.agreementVersion,
            actor: 'Klien',
            action: `Pendanaan simulasi ${target ? formatRupiah(target.amount) : ''} dicatat untuk ${target?.title ?? 'milestone'}.`,
            timestamp: `Hari ini, ${formatNowShort()}`,
          },
        ],
      }
    })
  }

  function handleApproveMilestone(milestoneId: string) {
    updateActiveProject((prev) => {
      const target = prev.milestones.find((m) => m.id === milestoneId)
      return {
        ...prev,
        milestones: prev.milestones.map((m) =>
          m.id === milestoneId ? { ...m, status: 'Disetujui' } : m,
        ),
        approvals: [
          ...prev.approvals,
          {
            id: 'a-' + Date.now(),
            version: prev.agreementVersion,
            actor: 'Klien',
            action: `Menyetujui bukti hasil dan melepas dana simulasi ${target ? formatRupiah(target.amount) : ''} untuk ${target?.title ?? 'milestone'}.`,
            timestamp: `Hari ini, ${formatNowShort()}`,
          },
        ],
      }
    })
  }

  function handleRequestRevision(milestoneId: string, note: string) {
    updateActiveProject((prev) => {
      const target = prev.milestones.find((m) => m.id === milestoneId)
      return {
        ...prev,
        revisionsUsed: Math.min(prev.revisionQuota, prev.revisionsUsed + 1),
        milestones: prev.milestones.map((m) =>
          m.id === milestoneId ? { ...m, status: 'Perlu revisi', clientFeedback: note } : m,
        ),
        approvals: [
          ...prev.approvals,
          {
            id: 'a-' + Date.now(),
            version: prev.agreementVersion,
            actor: 'Klien',
            action: `Meminta revisi pada ${target?.title ?? 'milestone'}: ${note}`,
            timestamp: `Hari ini, ${formatNowShort()}`,
          },
        ],
      }
    })
  }

  function handleRaiseDispute(milestoneId: string, reason: string) {
    updateActiveProject((prev) => {
      const target = prev.milestones.find((m) => m.id === milestoneId)
      return {
        ...prev,
        milestones: prev.milestones.map((m) =>
          m.id === milestoneId ? { ...m, status: 'Sengketa terbuka', clientFeedback: reason } : m,
        ),
        approvals: [
          ...prev.approvals,
          {
            id: 'a-' + Date.now(),
            version: prev.agreementVersion,
            actor: 'Klien',
            action: `Mengajukan perbedaan pendapat pada ${target?.title ?? 'milestone'}: ${reason}`,
            timestamp: `Hari ini, ${formatNowShort()}`,
          },
        ],
      }
    })
  }

  function handleSendMessage(text: string) {
    const ambiguous = detectAmbiguousPhrases(text)
    updateActiveProject((prev) => ({
      ...prev,
      messages: [
        ...prev.messages,
        {
          id: 'msg-' + Date.now(),
          sender: 'Klien',
          text,
          timestamp: formatNowShort(),
          ambiguousPhrases: ambiguous,
        },
      ],
    }))
  }

  function handleToggleOfferItem(id: string) {
    updateActiveProject((prev) => ({
      ...prev,
      offerItems: prev.offerItems.map((item) =>
        item.id === id ? { ...item, selected: !item.selected } : item,
      ),
    }))
  }

  function handleApproveOffer() {
    updateActiveProject((prev) => {
      const chosen = prev.offerItems.filter((item) => item.selected)
      const total = calculateSelectedOfferTotal(prev.offerItems)
      const status = chosen.length === prev.offerItems.length ? 'Disetujui semua' : 'Disetujui sebagian'
      const nextVersion = prev.offerVersion + 1

      return {
        ...prev,
        offerVersion: nextVersion,
        offerStatus: status,
        approvedAddonValue: total,
        agreementVersion: `v1.${nextVersion - 1}`,
        approvals: [
          ...prev.approvals,
          {
            id: 'a-' + Date.now(),
            version: `v1.${nextVersion - 1}`,
            actor: 'Klien',
            action: `Menyetujui penawaran tambahan (${chosen.map((c) => c.label).join(', ')}) sebesar ${formatRupiah(total)}.`,
            timestamp: `Hari ini, ${formatNowShort()}`,
          },
        ],
      }
    })
  }

  function handleRejectOffer() {
    updateActiveProject((prev) => ({
      ...prev,
      offerStatus: 'Ditolak',
      approvedAddonValue: 0,
      approvals: [
        ...prev.approvals,
        {
          id: 'a-' + Date.now(),
          version: prev.agreementVersion,
          actor: 'Klien',
          action: 'Menolak draf penawaran tambahan. Nilai proyek tetap sesuai kesepakatan awal.',
          timestamp: `Hari ini, ${formatNowShort()}`,
        },
      ],
    }))
  }

  function handleAskObserver(question: string) {
    updateActiveProject((prev) => {
      const remaining = Math.max(0, prev.revisionQuota - prev.revisionsUsed)
      const reply = answerFromProgressNotes(
        question,
        prev.progressUpdates,
        prev.baseValue,
        prev.approvedAddonValue,
        remaining,
      )
      return {
        ...prev,
        observerHistory: [
          { ...reply, id: 'obs-' + Date.now(), timestamp: formatNowShort() },
          ...prev.observerHistory,
        ],
      }
    })
  }

  function handleToggleInvite(candidateId: string) {
    setWorkspace((prev) => ({
      ...prev,
      candidates: prev.candidates.map((cand) =>
        cand.id === candidateId ? { ...cand, invited: !cand.invited } : cand,
      ),
    }))
  }

  function handleCreateDraftProject(payload: {
    title: string
    budget: number
    deadline: string
    revisionQuota: number
  }) {
    setWorkspace((prev) => {
      const next = createProjectFromDraft(
        prev.projects.length,
        payload,
        prev.candidates,
        prev.profile,
      )
      return {
        ...prev,
        activeProjectId: next.id,
        projects: [next, ...prev.projects],
      }
    })
    setActiveTab('daftar')
  }

  function handleSaveProfile(profile: CustomerProfile) {
    setWorkspace((prev) => ({ ...prev, profile }))
  }

  function handleResetDemo() {
    window.localStorage.removeItem(STORAGE_KEY)
    window.localStorage.removeItem(NOTICE_KEY)
    setWorkspace(INITIAL_WORKSPACE_STATE)
    setActiveTab('daftar')
    setNoticeOpen(true)
  }

  const chosenOffers = project.offerItems.filter((item) => item.selected)

  function renderNavButton(item: NavEntry) {
    const Icon = item.icon
    const count =
      item.id === 'chat'
        ? pendingOfferCount
        : item.id === 'proyek'
          ? pendingReviewCount
          : item.id === 'daftar'
            ? workspace.projects.length
            : 0
    return (
      <button
        key={item.id}
        type="button"
        className="tbc-nav-item"
        title={!sidebarOpen ? item.label : undefined}
        aria-label={item.label}
        aria-current={activeTab === item.id ? 'page' : undefined}
        onClick={() => setActiveTab(item.id)}
      >
        <span className="tbc-nav-main">
          <Icon size={18} strokeWidth={1.9} className="tbc-nav-icon" aria-hidden="true" />
          <span className="tbc-nav-text">{item.label}</span>
        </span>
        {count > 0 && (
          <span className={item.id === 'daftar' ? 'tbc-nav-count is-neutral' : 'tbc-nav-count'}>
            {count}
          </span>
        )}
      </button>
    )
  }

  return (
    <div className={sidebarOpen ? 'tbc-app' : 'tbc-app tbc-sidebar-collapsed'}>
      <aside className="tbc-rail" aria-label="Menu workspace pelanggan">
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
            title={sidebarOpen ? 'Ciutkan menu' : 'Perluas menu'}
            onClick={toggleSidebar}
          >
            {sidebarOpen ? (
              <PanelLeftClose size={17} strokeWidth={2} aria-hidden="true" />
            ) : (
              <PanelLeftOpen size={17} strokeWidth={2} aria-hidden="true" />
            )}
          </button>
        </div>

        <nav className="tbc-nav" aria-label="Menu utama pelanggan">
          {GLOBAL_NAV.map(renderNavButton)}

          <div className="tbc-nav-divider" aria-hidden="true" />

          <div className="tbc-project-switcher">
            <label htmlFor="active-project-select" className="tbc-switcher-label">
              Proyek aktif
            </label>
            <select
              id="active-project-select"
              className="tbc-switcher-select"
              value={workspace.activeProjectId}
              onChange={(e) => handleSelectProject(e.target.value)}
            >
              {workspace.projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.id} · {p.title}
                </option>
              ))}
            </select>
          </div>

          {PROJECT_NAV.map(renderNavButton)}
        </nav>

        <div className="tbc-mobile-meta">
          <Link to="/" className="font-bold text-[#0b5b98]">Beranda</Link>
          <Link to="/login" className="font-bold text-[#0b5b98]">Akun</Link>
          <button type="button" className="font-bold text-[#475569]" onClick={handleResetDemo}>
            Reset simulasi
          </button>
        </div>

        <div className="tbc-rail-footer">
          <Link to="/" className="tbc-rail-link" title={!sidebarOpen ? 'Kembali ke beranda' : undefined}>
            <Home size={17} strokeWidth={1.9} className="tbc-nav-icon" aria-hidden="true" />
            <span className="tbc-nav-text">Kembali ke beranda</span>
          </Link>
          <Link to="/login" className="tbc-rail-link" title={!sidebarOpen ? 'Halaman akun' : undefined}>
            <UserCircle2 size={17} strokeWidth={1.9} className="tbc-nav-icon" aria-hidden="true" />
            <span className="tbc-nav-text">Halaman akun</span>
          </Link>
          <button type="button" className="tbc-rail-link" title={!sidebarOpen ? 'Reset data simulasi' : undefined} onClick={handleResetDemo}>
            <RotateCcw size={17} strokeWidth={1.9} className="tbc-nav-icon" aria-hidden="true" />
            <span className="tbc-nav-text">Reset data simulasi</span>
          </button>
        </div>
      </aside>

      <div className="tbc-main">
        <header className="tbc-topbar">
          <div className="tbc-topbar-title">
            <h1>{isProjectScopedTab ? `${currentNav.label}` : currentNav.label}</h1>
            <p>
              {isProjectScopedTab
                ? `${project.id} · ${project.title} (${project.freelancerLabel})`
                : currentNav.subtitle}
            </p>
          </div>
          {isProjectScopedTab && (
            <div className="tbc-metrics" aria-label="Ringkasan nilai proyek">
              <div className="tbc-metric-chip">
                <span className="tbc-metric-icon" aria-hidden="true">
                  <FileCheck2 size={15} strokeWidth={2.2} />
                </span>
                <div className="tbc-metric-copy">
                  <span className="tbc-metric-label">Kesepakatan {project.agreementVersion}</span>
                  <strong>{formatRupiah(totalApprovedValue)}</strong>
                </div>
              </div>
              <div className="tbc-metric-chip">
                <span className="tbc-metric-icon" aria-hidden="true">
                  <RotateCcw size={15} strokeWidth={2.2} />
                </span>
                <div className="tbc-metric-copy">
                  <span className="tbc-metric-label">Sisa revisi</span>
                  <strong>{remainingRevisions}/{project.revisionQuota}</strong>
                </div>
              </div>
            </div>
          )}
        </header>

        <main className="tbc-content">
          {activeTab === 'daftar' && (
            <ProjectsListTab
              projects={workspace.projects}
              activeProjectId={workspace.activeProjectId}
              onOpenProject={(id) => {
                setWorkspace((prev) => ({ ...prev, activeProjectId: id }))
                setActiveTab('proyek')
              }}
              onCreateNewClick={() => setActiveTab('buat')}
            />
          )}

          {activeTab === 'chat' && (
            <ChatOfferTab
              key={project.id}
              project={project}
              onSendMessage={handleSendMessage}
              onToggleOfferItem={handleToggleOfferItem}
              onApproveOffer={handleApproveOffer}
              onRejectOffer={handleRejectOffer}
              onOpenPdfPreview={() => setPdfOpen(true)}
            />
          )}

          {activeTab === 'proyek' && (
            <ProjectApprovalTab
              key={project.id}
              project={project}
              onFundMilestone={handleFundMilestone}
              onApproveMilestone={handleApproveMilestone}
              onRequestRevision={handleRequestRevision}
              onRaiseDispute={handleRaiseDispute}
            />
          )}

          {activeTab === 'pengamat' && (
            <ObserverPageTab key={project.id} project={project} onAskObserver={handleAskObserver} />
          )}

          {activeTab === 'kandidat' && (
            <CandidateFinderTab project={project} onToggleInvite={handleToggleInvite} />
          )}

          {activeTab === 'buat' && (
            <NewProjectTab onCreateDraftProject={handleCreateDraftProject} />
          )}

          {activeTab === 'profil' && (
            <CustomerProfileTab project={project} onSaveProfile={handleSaveProfile} />
          )}
        </main>
      </div>

      {noticeOpen && (
        <div
          className="tbc-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ai-notice-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) dismissNotice()
          }}
        >
          <div className="tbc-modal tbc-modal-compact">
            <div>
              <h2 id="ai-notice-title" className="m-0 text-base font-extrabold text-[#0f172a]">
                Pemberitahuan pembacaan chat
              </h2>
              <p className="mt-2 m-0 text-[13.5px] leading-relaxed text-[#334155]">
                Chat dalam aplikasi dibaca agen AI untuk memeriksa kesepakatan dan menandai kata ambigu. Agen tidak dapat menyetujui hasil atau melepas dana. Keputusan tetap milik Anda.
              </p>
            </div>
            <div className="flex justify-end">
              <button type="button" className="tbc-btn tbc-btn-primary" onClick={dismissNotice}>
                Mengerti
              </button>
            </div>
          </div>
        </div>
      )}

      {pdfOpen && (
        <div
          className="tbc-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cust-pdf-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPdfOpen(false)
          }}
        >
          <div className="tbc-modal">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="cust-pdf-title" className="text-base font-extrabold text-[#0f172a]">
                  Pratinjau Dokumen Kesepakatan & Penawaran
                </h2>
                <p className="mt-1 text-xs text-[#475569]">
                  Simulasi PDF. Dokumen resmi hanya terbit dari versi yang disetujui kedua pihak.
                </p>
              </div>
              <button type="button" className="tbc-btn tbc-btn-secondary" onClick={() => setPdfOpen(false)}>
                Tutup
              </button>
            </div>

            <div className="grid gap-3 border-y border-[#e2e8f0] py-4 text-[13px]">
              <div className="flex flex-wrap justify-between gap-2">
                <span><strong>Kode proyek:</strong> {project.id} ({project.agreementVersion})</span>
                <span className="tbc-status tbc-status-warn">{project.offerStatus}</span>
              </div>
              <p className="m-0"><strong>Proyek:</strong> {project.title}</p>
              <p className="m-0"><strong>Freelancer:</strong> {project.freelancerLabel}</p>
              <p className="m-0"><strong>Nilai awal:</strong> {formatRupiah(project.baseValue)}</p>

              <table className="tbc-table mt-2">
                <thead>
                  <tr>
                    <th>Fitur tambahan</th>
                    <th>Rujukan</th>
                    <th>Biaya</th>
                  </tr>
                </thead>
                <tbody>
                  {chosenOffers.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="text-[#475569]">Tidak ada fitur tambahan yang dipilih.</td>
                    </tr>
                  ) : (
                    chosenOffers.map((item) => (
                      <tr key={item.id}>
                        <td>{item.label}</td>
                        <td>{item.clauseRef}</td>
                        <td>{formatRupiah(item.price)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>

              <div className="flex flex-wrap justify-between gap-2 pt-2">
                <span className="font-semibold text-[#334155]">
                  Tambahan terpilih: {formatRupiah(selectedOfferTotal)}
                </span>
                <strong className="text-base text-[#0f172a]">
                  Total proyek: {formatRupiah(project.baseValue + selectedOfferTotal)}
                </strong>
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" className="tbc-btn tbc-btn-secondary" onClick={() => window.print()}>
                Cetak / Simpan PDF
              </button>
              <button type="button" className="tbc-btn tbc-btn-primary" onClick={() => setPdfOpen(false)}>
                Selesai meninjau
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
