import { useEffect, useState } from 'react'
import {
  Bell,
  Briefcase,
  CheckSquare,
  CreditCard,
  FileCheck2,
  FilePlus2,
  FolderKanban,
  Heart,
  Home,
  LayoutDashboard,
  MessageSquareText,
  RotateCcw,
  Search,
  Star,
  UserCircle2,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { TrustBridgeLogo } from '../components/brand/TrustBridgeLogo'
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
import OffersInboxTab from './components/OffersInboxTab'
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
const READ_COUNTS_KEY = 'trustbridge-customer-read-counts-v1'

function loadReadCounts(): Record<string, number> {
  try {
    const raw = window.localStorage.getItem(READ_COUNTS_KEY)
    return raw ? (JSON.parse(raw) as Record<string, number>) : {}
  } catch {
    return {}
  }
}

type NavEntry = {
  key: string
  id: CustomerTab
  label: string
  subtitle: string
  icon: typeof MessageSquareText
  scrollTo?: string
}

const PRIMARY_NAV: NavEntry[] = [
  {
    key: 'beranda',
    id: 'daftar',
    label: 'Beranda',
    subtitle: 'Kelola seluruh proyek aktif dan selesai milik Anda dalam satu daftar.',
    icon: LayoutDashboard,
  },
  {
    key: 'proyek-saya',
    id: 'daftar',
    label: 'Proyek Saya',
    subtitle: 'Daftar seluruh proyek yang Anda buat dan kelola.',
    icon: FolderKanban,
    scrollTo: 'projects-list-heading',
  },
  {
    key: 'buat',
    id: 'buat',
    label: 'Buat Proyek',
    subtitle: 'Susun ruang lingkup awal, anggaran, dan batas revisi sebelum deal.',
    icon: FilePlus2,
  },
  {
    key: 'kandidat',
    id: 'kandidat',
    label: 'Cari Freelancer',
    subtitle: 'Cocokkan kebutuhan website dengan profil fiktif beserta alasannya.',
    icon: Search,
  },
  {
    key: 'penawaran',
    id: 'penawaran',
    label: 'Penawaran Masuk',
    subtitle: 'Lihat, bandingkan, dan pilih penawaran tambahan untuk proyek Anda.',
    icon: Briefcase,
  },
  {
    key: 'milestone',
    id: 'proyek',
    label: 'Milestone & Persetujuan',
    subtitle: 'Pantau hasil pekerjaan, periksa bukti, dan berikan keputusan pada setiap milestone.',
    icon: CheckSquare,
  },
  {
    key: 'pembayaran',
    id: 'pembayaran',
    label: 'Pembayaran',
    subtitle: 'Ringkasan dana simulasi escrow dan status pelepasan per milestone.',
    icon: CreditCard,
  },
]

const SECONDARY_NAV: NavEntry[] = [
  {
    key: 'pesan',
    id: 'chat',
    label: 'Pesan & Diskusi',
    subtitle: 'Diskusikan permintaan dan pilih fitur tambahan sebelum biaya berubah.',
    icon: MessageSquareText,
  },
  {
    key: 'favorit',
    id: 'favorit',
    label: 'Favorit Freelancer',
    subtitle: 'Freelancer yang sudah Anda undang atau simpan untuk proyek.',
    icon: Heart,
  },
  {
    key: 'ulasan',
    id: 'ulasan',
    label: 'Ulasan & Rating',
    subtitle: 'Pantau proyek selesai yang siap diberi ulasan kerja.',
    icon: Star,
  },
]

const ALL_NAV = [...PRIMARY_NAV, ...SECONDARY_NAV]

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
  const [readCounts, setReadCounts] = useState<Record<string, number>>(loadReadCounts)
  const [searchQuery, setSearchQuery] = useState('')
  const [pdfOpen, setPdfOpen] = useState(false)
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
  const isProjectScopedTab = activeTab === 'chat' || activeTab === 'proyek' || activeTab === 'pengamat'
  const currentNav = ALL_NAV.find((n) => n.id === activeTab) ?? PRIMARY_NAV[0]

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

  useEffect(() => {
    try {
      window.localStorage.setItem(READ_COUNTS_KEY, JSON.stringify(readCounts))
    } catch {
      // Abaikan jika localStorage diblokir browser.
    }
  }, [readCounts])

  function markThreadRead(projectId: string, msgCount: number) {
    setReadCounts((prev) =>
      (prev[projectId] ?? 0) >= msgCount ? prev : { ...prev, [projectId]: msgCount },
    )
  }

  function getUnreadCount(proj: CustomerProjectState): number {
    return Math.max(0, proj.messages.length - (readCounts[proj.id] ?? 0))
  }

  const totalUnreadMessages = workspace.projects.reduce(
    (sum, p) => sum + getUnreadCount(p),
    0,
  )

  const chosenOffers = project.offerItems.filter((item) => item.selected)
  const displayName = workspace.profile.displayName.trim() || 'Pelanggan'
  const firstName = displayName.split(/\s+/)[0]
  const initials = displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
  const totalNotifications = pendingOfferCount + pendingReviewCount

  function renderNavButton(item: NavEntry) {
    const Icon = item.icon
    const count =
      item.key === 'proyek-saya'
        ? workspace.projects.length
        : item.key === 'penawaran'
          ? workspace.candidates.length
          : item.key === 'milestone'
            ? pendingReviewCount
            : item.key === 'pesan'
              ? totalUnreadMessages
              : 0
    const isActive =
      item.key === 'beranda'
        ? activeTab === 'daftar'
        : item.key === 'proyek-saya'
          ? false
          : activeTab === item.id

    return (
      <button
        key={item.key}
        type="button"
        className="tbc-nav-item"
        aria-label={item.label}
        aria-current={isActive ? 'page' : undefined}
        onClick={() => {
          setActiveTab(item.id)
          if (item.key === 'pesan') {
            markThreadRead(project.id, project.messages.length)
          }
          if (item.scrollTo) {
            window.setTimeout(() => {
              document.getElementById(item.scrollTo!)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
            }, 60)
          }
        }}
      >
        <span className="tbc-nav-main">
          <Icon size={18} strokeWidth={1.9} className="tbc-nav-icon" aria-hidden="true" />
          <span className="tbc-nav-text">{item.label}</span>
        </span>
        {count > 0 && (
          <span className="tbc-nav-count is-neutral">{count}</span>
        )}
      </button>
    )
  }

  return (
    <div className="tbc-app">
      <aside className="tbc-rail" aria-label="Menu workspace pelanggan">
        <div className="tbc-brand-row">
          <Link to="/" className="tbc-brand" title="TrustBridge Beranda">
            <TrustBridgeLogo tone="light" showWordmark size={32} />
            <span className="tbc-role-pill">Pelanggan</span>
          </Link>
        </div>

        <nav className="tbc-nav" aria-label="Menu utama pelanggan">
          {PRIMARY_NAV.map(renderNavButton)}

          <div className="tbc-nav-divider" aria-hidden="true" />

          {SECONDARY_NAV.map(renderNavButton)}
        </nav>

        <div className="tbc-rail-footer">
          <Link to="/" className="tbc-rail-link">
            <Home size={17} strokeWidth={1.9} className="tbc-nav-icon" aria-hidden="true" />
            <span className="tbc-nav-text">Kembali ke beranda</span>
          </Link>
          <Link to="/login" className="tbc-rail-link">
            <UserCircle2 size={17} strokeWidth={1.9} className="tbc-nav-icon" aria-hidden="true" />
            <span className="tbc-nav-text">Halaman akun</span>
          </Link>
        </div>
      </aside>

      <div className="tbc-main">
        <header className="tbc-topbar">
          <div className="tbc-topbar-title">
            <h1>{activeTab === 'daftar' ? `Halo, ${firstName}` : currentNav.label}</h1>
            <p>
              {activeTab === 'daftar'
                ? 'Selamat datang di trustbridge. Kelola proyek, pantau milestone, dan tinjau kesepakatan Anda.'
                : isProjectScopedTab
                  ? `${project.id} · ${project.title} (${project.freelancerLabel})`
                  : currentNav.subtitle}
            </p>
          </div>

          <div className="tbc-topbar-right">
            {isProjectScopedTab ? (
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
            ) : (
              <label className="tbc-search-box" aria-label="Cari proyek atau freelancer">
                <Search size={16} strokeWidth={2} aria-hidden="true" />
                <input
                  type="search"
                  placeholder="Cari freelancer, kode, atau proyek..."
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value)
                    if (activeTab !== 'daftar') setActiveTab('daftar')
                  }}
                />
              </label>
            )}

            <button
              type="button"
              className="tbc-icon-btn"
              aria-label={`Notifikasi (${totalNotifications} perlu ditinjau)`}
              title={
                totalNotifications > 0
                  ? `${totalNotifications} item menunggu tinjauan`
                  : 'Tidak ada notifikasi baru'
              }
              onClick={() => setActiveTab(pendingOfferCount > 0 ? 'chat' : 'proyek')}
            >
              <Bell size={18} strokeWidth={2} aria-hidden="true" />
              {totalNotifications > 0 && <span className="tbc-bell-dot" aria-hidden="true" />}
            </button>

            <button
              type="button"
              className="tbc-user-chip"
              onClick={() => setActiveTab('profil')}
              aria-label="Buka profil saya"
            >
              <span className="tbc-user-avatar" aria-hidden="true">
                {workspace.profile.avatarUrl ? (
                  <img src={workspace.profile.avatarUrl} alt="" />
                ) : (
                  initials || 'P'
                )}
              </span>
              <span className="tbc-user-name">{firstName}</span>
            </button>
          </div>
        </header>

        <main className="tbc-content">
          {activeTab === 'daftar' && (
            <ProjectsListTab
              projects={workspace.projects}
              activeProjectId={workspace.activeProjectId}
              searchQuery={searchQuery}
              onOpenProject={(id) => {
                setWorkspace((prev) => ({ ...prev, activeProjectId: id }))
                setActiveTab('proyek')
              }}
              onChatProject={(id) => {
                setWorkspace((prev) => ({ ...prev, activeProjectId: id }))
                setActiveTab('chat')
              }}
              onCreateNewClick={() => setActiveTab('buat')}
              onFindCandidatesClick={() => setActiveTab('kandidat')}
              onViewOffersClick={() => setActiveTab('penawaran')}
            />
          )}

          {activeTab === 'penawaran' && (
            <OffersInboxTab
              project={project}
              projects={workspace.projects}
              onSelectProject={(id) =>
                setWorkspace((prev) => ({ ...prev, activeProjectId: id }))
              }
              onToggleInvite={handleToggleInvite}
              onOpenChat={() => setActiveTab('chat')}
              onManageProject={() => setActiveTab('proyek')}
            />
          )}

          {activeTab === 'chat' && (
            <ChatOfferTab
              project={project}
              projects={workspace.projects}
              readCounts={readCounts}
              onMarkThreadRead={markThreadRead}
              onSelectProject={(id) =>
                setWorkspace((prev) => ({ ...prev, activeProjectId: id }))
              }
              onOpenDetail={() => setActiveTab('proyek')}
              onSendMessage={(text) => {
                handleSendMessage(text)
                markThreadRead(project.id, project.messages.length + 1)
              }}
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
              projects={workspace.projects}
              onSelectProject={(id) =>
                setWorkspace((prev) => ({ ...prev, activeProjectId: id }))
              }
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
            <CandidateFinderTab
              project={project}
              onToggleInvite={handleToggleInvite}
              onOpenChat={() => setActiveTab('chat')}
            />
          )}

          {activeTab === 'buat' && (
            <NewProjectTab onCreateDraftProject={handleCreateDraftProject} />
          )}

          {activeTab === 'profil' && (
            <CustomerProfileTab
              project={project}
              projects={workspace.projects}
              onSaveProfile={handleSaveProfile}
            />
          )}

          {activeTab === 'pembayaran' && (
            <section className="tbc-surface">
              <div className="tbc-surface-head">
                <div>
                  <h2>Pembayaran ({project.id})</h2>
                  <p>Catatan dana simulasi per milestone pada proyek {project.title}.</p>
                </div>
                <button
                  type="button"
                  className="tbc-btn tbc-btn-secondary tbc-btn-sm"
                  onClick={() => setActiveTab('proyek')}
                >
                  Buka Milestone & Persetujuan
                </button>
              </div>
              <div className="tbc-surface-pad overflow-x-auto">
                <table className="tbc-table">
                  <thead>
                    <tr>
                      <th>Milestone</th>
                      <th>Tenggat</th>
                      <th>Status</th>
                      <th>Nominal (simulasi)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {project.milestones.map((m) => (
                      <tr key={m.id}>
                        <td><strong>{m.title}</strong></td>
                        <td>{m.dueDate}</td>
                        <td>
                          <span className={m.status === 'Disetujui' ? 'tbc-status tbc-status-ok' : m.status === 'Sengketa terbuka' ? 'tbc-status tbc-status-danger' : 'tbc-status tbc-status-info'}>
                            {m.status}
                          </span>
                        </td>
                        <td><strong>{formatRupiah(m.amount)}</strong></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {activeTab === 'favorit' && (
            <section className="tbc-surface">
              <div className="tbc-surface-head">
                <div>
                  <h2>Favorit Freelancer</h2>
                  <p>Freelancer yang sudah Anda undang dari halaman Cari Freelancer.</p>
                </div>
                <button type="button" className="tbc-btn tbc-btn-primary tbc-btn-sm" onClick={() => setActiveTab('kandidat')}>
                  Cari Freelancer
                </button>
              </div>
              <div className="tbc-surface-pad">
                {workspace.candidates.filter((c) => c.invited).length === 0 ? (
                  <p className="m-0 text-[13px] text-[#475569]">
                    Belum ada freelancer yang disimpan atau diundang.
                  </p>
                ) : (
                  <div className="tbc-projects-list">
                    {workspace.candidates
                      .filter((c) => c.invited)
                      .map((c) => (
                        <div key={c.id} className="tbc-proj-card">
                          <span className="tbc-proj-glyph" aria-hidden="true">
                            <Heart size={18} strokeWidth={2} />
                          </span>
                          <div className="tbc-proj-info">
                            <h3>{c.displayName}</h3>
                            <p className="tbc-proj-meta">{c.roleTitle} · {c.experience}</p>
                          </div>
                          <span className="tbc-status tbc-status-ok">{c.availability}</span>
                          <button
                            type="button"
                            className="tbc-btn tbc-btn-secondary tbc-btn-sm"
                            onClick={() => handleToggleInvite(c.id)}
                          >
                            Hapus
                          </button>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            </section>
          )}

          {activeTab === 'ulasan' && (
            <section className="tbc-surface">
              <div className="tbc-surface-head">
                <div>
                  <h2>Ulasan & Rating</h2>
                  <p>Ulasan hanya dapat diberikan setelah seluruh milestone proyek selesai.</p>
                </div>
              </div>
              <div className="tbc-surface-pad">
                {workspace.projects.filter((p) => p.milestones.length > 0 && p.milestones.every((m) => m.status === 'Disetujui')).length === 0 ? (
                  <p className="m-0 text-[13px] text-[#475569]">
                    Belum ada proyek yang selesai untuk diberi ulasan.
                  </p>
                ) : (
                  <div className="tbc-projects-list">
                    {workspace.projects
                      .filter((p) => p.milestones.length > 0 && p.milestones.every((m) => m.status === 'Disetujui'))
                      .map((p) => (
                        <div key={p.id} className="tbc-proj-card">
                          <span className="tbc-proj-glyph is-violet" aria-hidden="true">
                            <Star size={18} strokeWidth={2} />
                          </span>
                          <div className="tbc-proj-info">
                            <h3>{p.title}</h3>
                            <p className="tbc-proj-meta">{p.id} · {p.freelancerLabel}</p>
                          </div>
                          <span className="tbc-status tbc-status-ok">Selesai</span>
                          <button
                            type="button"
                            className="tbc-btn tbc-btn-secondary tbc-btn-sm"
                            onClick={() => {
                              setWorkspace((prev) => ({ ...prev, activeProjectId: p.id }))
                              setActiveTab('proyek')
                            }}
                          >
                            Lihat proyek
                          </button>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            </section>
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
