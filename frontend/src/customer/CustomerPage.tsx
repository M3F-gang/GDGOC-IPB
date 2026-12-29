import { useEffect, useMemo, useState } from 'react'
import {
  CheckSquare,
  FileCheck2,
  FilePlus2,
  FolderKanban,
  Home,
  LogOut,
  MessageSquareText,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  RotateCcw,
  ScanEye,
  User,
  UserCircle2,
  UserSearch,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAccountAction, useProfile } from '../accounts'
import {
  toCandidateProfile,
  toCustomerProjectState,
  useApproveMilestone,
  useApproveOffer,
  useCreateWorkspaceProject,
  useDisputeMilestone,
  useFreelancers,
  useFundMilestone,
  useInviteFreelancerById,
  useRejectOffer,
  useRemoveFreelancerMember,
  useRequestMilestoneRevision,
  useToggleOfferSelection,
  useWorkspaceProjects,
  type FreelancerDirectoryItem,
} from '../lib/workspaceApi'
import ProjectPdfModal from '../components/workspace/ProjectPdfModal'
import AgreementPanel from '../components/workspace/AgreementPanel'
import {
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
  ObserverAnswer,
} from './types'
import './customer.css'

const PROFILE_STORAGE_KEY = 'trustbridge-customer-profile-v1'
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
    subtitle: 'Kelola seluruh proyek aktif dan selesai milik Anda langsung dari server.',
    icon: FolderKanban,
  },
  {
    id: 'kandidat',
    label: 'Cari Kandidat',
    subtitle: 'Temukan freelancer terdaftar beserta keahlian dan tarif dasarnya.',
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

function loadSavedProfile(): CustomerProfile {
  try {
    const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY)
    if (!raw) return INITIAL_WORKSPACE_STATE.profile
    return {
      ...INITIAL_WORKSPACE_STATE.profile,
      ...(JSON.parse(raw) as Partial<CustomerProfile>),
    }
  } catch {
    return INITIAL_WORKSPACE_STATE.profile
  }
}

function formatNowShort(): string {
  const now = new Date()
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
}

function formatShortTime(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

export default function CustomerPage() {
  const { data: account } = useProfile()
  const accountAction = useAccountAction()
  const isLoggedIn = Boolean(account)

  const [activeTab, setActiveTab] = useState<CustomerTab>('daftar')
  const [selectedProjectId, setSelectedProjectId] = useState<number | null>(null)
  const [candidateFilters, setCandidateFilters] = useState({ q: '', maxRate: 0 })
  const [observerByProject, setObserverByProject] = useState<Record<string, ObserverAnswer[]>>({})
  const [savedProfile, setSavedProfile] = useState<CustomerProfile>(loadSavedProfile)
  const [pdfOpen, setPdfOpen] = useState(false)
  const [busyMilestoneId, setBusyMilestoneId] = useState<string | null>(null)
  const [busyUserId, setBusyUserId] = useState<number | null>(null)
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

  const projectsQuery = useWorkspaceProjects(isLoggedIn)
  const rawProjects = useMemo(() => projectsQuery.data ?? [], [projectsQuery.data])

  const activeApiProject = useMemo(() => {
    if (rawProjects.length === 0) return null
    if (selectedProjectId !== null) {
      return rawProjects.find((p) => p.id === selectedProjectId) ?? rawProjects[0]
    }
    return rawProjects[0]
  }, [rawProjects, selectedProjectId])

  const activeApiProjectId = activeApiProject?.id ?? null

  useEffect(() => {
    if (!activeApiProjectId) return
    let cancelled = false
    const key = String(activeApiProjectId)
    fetch(`/api/projects/${activeApiProjectId}/repository/observations`)
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (cancelled || !data || !Array.isArray(data.answers)) return
        const server: ObserverAnswer[] = data.answers.map((item: { id: number; question: string; answer: string; citations?: string[]; created_at: string }) => ({
          id: `obs-${item.id}`,
          question: item.question,
          answer: item.answer,
          citations: Array.isArray(item.citations) ? item.citations : [],
          timestamp: formatShortTime(item.created_at),
        }))
        setObserverByProject((prev) => {
          const local = prev[key] ?? []
          const serverIds = new Set(server.map((item) => item.id))
          return { ...prev, [key]: [...local.filter((item) => !serverIds.has(item.id)), ...server] }
        })
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [activeApiProjectId])

  const freelancersQuery = useFreelancers(isLoggedIn, {
    projectId: activeApiProjectId,
    q: candidateFilters.q,
    maxRate: candidateFilters.maxRate,
  })
  const rawFreelancers = useMemo(() => freelancersQuery.data ?? [], [freelancersQuery.data])

  const createProjectMut = useCreateWorkspaceProject()
  const inviteMut = useInviteFreelancerById()
  const removeMemberMut = useRemoveFreelancerMember()
  const fundMut = useFundMilestone()
  const approveMut = useApproveMilestone()
  const revisionMut = useRequestMilestoneRevision()
  const disputeMut = useDisputeMilestone()
  const toggleOfferMut = useToggleOfferSelection()
  const approveOfferMut = useApproveOffer()
  const rejectOfferMut = useRejectOffer()
  const offerBusy = toggleOfferMut.isPending || approveOfferMut.isPending || rejectOfferMut.isPending

  useEffect(() => {
    document.title = 'Workspace Pelanggan | TrustBridge'
  }, [])

  useEffect(() => {
    try {
      window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(savedProfile))
    } catch {
      // Abaikan jika localStorage diblokir browser.
    }
  }, [savedProfile])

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

  const effectiveProfile: CustomerProfile = useMemo(() => {
    if (!account) return savedProfile
    return {
      ...savedProfile,
      displayName:
        savedProfile.displayName && savedProfile.displayName !== INITIAL_WORKSPACE_STATE.profile.displayName
          ? savedProfile.displayName
          : account.name,
      email: savedProfile.email || account.email,
    }
  }, [account, savedProfile])

  const mappedCandidates = useMemo(
    () => rawFreelancers.map(toCandidateProfile),
    [rawFreelancers],
  )

  const mappedProjects: CustomerProjectState[] = useMemo(
    () =>
      rawProjects.map((p) => {
        const adapted = toCustomerProjectState(p, mappedCandidates, effectiveProfile)
        adapted.observerHistory = observerByProject[adapted.id] ?? []
        return adapted
      }),
    [effectiveProfile, mappedCandidates, observerByProject, rawProjects],
  )

  const activeProject = useMemo(() => {
    if (mappedProjects.length === 0) return null
    if (activeApiProjectId !== null) {
      return mappedProjects.find((p) => p.id === String(activeApiProjectId)) ?? mappedProjects[0]
    }
    return mappedProjects[0]
  }, [activeApiProjectId, mappedProjects])

  const totalApprovedValue = activeProject
    ? activeProject.baseValue + activeProject.approvedAddonValue
    : 0
  const remainingRevisions = activeProject
    ? Math.max(0, activeProject.revisionQuota - activeProject.revisionsUsed)
    : 0
  const pendingReviewCount = activeProject
    ? activeProject.milestones.filter((m) => m.status === 'Menunggu tinjauan').length
    : 0
  const pendingOfferCount =
    activeApiProject?.offer_status === 'Menunggu persetujuan Anda'
      ? activeApiProject.offer_items.length
      : 0
  const isProjectScopedTab = PROJECT_NAV.some((item) => item.id === activeTab)
  const currentNav = ALL_NAV.find((n) => n.id === activeTab) ?? GLOBAL_NAV[0]

  function handleSelectProject(projectIdStr: string) {
    const parsed = Number(projectIdStr)
    if (Number.isFinite(parsed) && parsed > 0) {
      setSelectedProjectId(parsed)
    }
    if (!isProjectScopedTab) setActiveTab('proyek')
  }

  async function handleFundMilestone(milestoneId: string) {
    if (!activeApiProjectId) return
    setBusyMilestoneId(milestoneId)
    try {
      await fundMut.mutateAsync({ projectId: activeApiProjectId, milestoneId: Number(milestoneId) })
    } finally {
      setBusyMilestoneId(null)
    }
  }

  async function handleApproveMilestone(milestoneId: string) {
    if (!activeApiProjectId) return
    setBusyMilestoneId(milestoneId)
    try {
      await approveMut.mutateAsync({ projectId: activeApiProjectId, milestoneId: Number(milestoneId) })
    } finally {
      setBusyMilestoneId(null)
    }
  }

  async function handleRequestRevision(milestoneId: string, note: string) {
    if (!activeApiProjectId) return
    setBusyMilestoneId(milestoneId)
    try {
      await revisionMut.mutateAsync({
        projectId: activeApiProjectId,
        milestoneId: Number(milestoneId),
        note,
      })
    } finally {
      setBusyMilestoneId(null)
    }
  }

  async function handleRaiseDispute(milestoneId: string, reason: string) {
    if (!activeApiProjectId) return
    setBusyMilestoneId(milestoneId)
    try {
      await disputeMut.mutateAsync({
        projectId: activeApiProjectId,
        milestoneId: Number(milestoneId),
        reason,
      })
    } finally {
      setBusyMilestoneId(null)
    }
  }

  async function handleAskObserver(question: string) {
    if (!activeProject || !activeApiProjectId) {
      throw new Error('Pilih proyek terlebih dahulu.')
    }
    const response = await fetch(`/api/projects/${activeApiProjectId}/repository/observe`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question }),
    })
    const data = await response.json().catch(() => null)
    if (!response.ok) {
      throw new Error(data?.error || 'Analisis progres gagal. Coba lagi.')
    }
    if (!data?.answer) {
      throw new Error('Respons analisis tidak valid. Coba lagi.')
    }
    const files: { path: string }[] = Array.isArray(data.files) ? data.files : []
    const changed: { path: string }[] = Array.isArray(data.changed_files) ? data.changed_files : []
    const changedPaths = Array.from(new Set(changed.map((file) => file.path).filter(Boolean)))
    const fallbackCitations = [
      data.commit && `Commit ${data.commit.slice(0, 12)}`,
      data.previous && `Sebelumnya ${data.previous.slice(0, 12)}`,
      ...changedPaths.slice(0, 6),
      changedPaths.length > 6 && `+${changedPaths.length - 6} berkas berubah`,
      changedPaths.length === 0 && files.length > 0 && `${files.length} berkas diperiksa`,
    ].filter((item): item is string => Boolean(item))
    const citations = Array.isArray(data.citations) && data.citations.length > 0 ? data.citations : fallbackCitations
    const entry: ObserverAnswer = {
      id: typeof data.id === 'number' ? `obs-${data.id}` : `obs-local-${Date.now()}`,
      question,
      answer: data.limitation ? `${data.answer}\n\n${data.limitation}` : data.answer,
      citations,
      timestamp: typeof data.created_at === 'string' ? formatShortTime(data.created_at) : formatNowShort(),
    }
    setObserverByProject((prev) => {
      const key = activeProject.id
      const existing = prev[key] ?? []
      return { ...prev, [key]: [entry, ...existing.filter((item) => item.id !== entry.id)] }
    })
  }

  async function handleToggleInvite(candidate: FreelancerDirectoryItem) {
    if (!activeApiProjectId) {
      throw new Error('Buat proyek terlebih dahulu sebelum mengundang freelancer.')
    }
    setBusyUserId(candidate.user_id)
    try {
      if (candidate.invited) {
        await removeMemberMut.mutateAsync({
          projectId: activeApiProjectId,
          userId: candidate.user_id,
        })
      } else {
        await inviteMut.mutateAsync({
          projectId: activeApiProjectId,
          freelancerId: candidate.user_id,
        })
      }
    } finally {
      setBusyUserId(null)
    }
  }

  async function handleCreateDraftProject(payload: {
    title: string
    category: string
    brief: string
    budget: number
    deadline: string
    revisionQuota: number
  }) {
    const created = await createProjectMut.mutateAsync({
      name: payload.title,
      category: payload.category,
      scope: payload.brief,
      budget: payload.budget,
      deadline: payload.deadline,
      revision_quota: payload.revisionQuota,
    })
    setSelectedProjectId(created.id)
    setActiveTab('daftar')
  }

  async function handleToggleOfferItem(id: string, nextSelected: boolean) {
    if (!activeApiProjectId) return
    await toggleOfferMut.mutateAsync({
      projectId: activeApiProjectId,
      offerId: Number(id),
      selected: nextSelected,
    })
  }

  async function handleApproveOffer() {
    if (!activeApiProjectId) return
    await approveOfferMut.mutateAsync(activeApiProjectId)
  }

  async function handleRejectOffer() {
    if (!activeApiProjectId) return
    await rejectOfferMut.mutateAsync(activeApiProjectId)
  }

  function handleRefreshAll() {
    void projectsQuery.refetch()
    void freelancersQuery.refetch()
  }

  const profileFallbackProject: CustomerProjectState = activeProject ?? {
    ...INITIAL_WORKSPACE_STATE.projects[0],
    id: '0',
    title: 'Belum ada proyek aktif',
    freelancerLabel: '-',
    milestones: [],
    clauses: [],
    approvals: [],
    messages: [],
    offerItems: [],
    progressUpdates: [],
    observerHistory: [],
    candidates: mappedCandidates,
    profile: effectiveProfile,
  }

  function renderNavButton(item: NavEntry) {
    const Icon = item.icon
    const count =
      item.id === 'chat'
        ? pendingOfferCount
        : item.id === 'proyek'
          ? pendingReviewCount
          : item.id === 'daftar'
            ? mappedProjects.length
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

  function renderNoActiveProjectCard(title: string) {
    return (
      <section className="tbc-surface" aria-label={title}>
        <div className="tbc-surface-pad grid gap-3 justify-items-start">
          <h2 className="m-0 text-[15px] font-extrabold text-[#0f172a]">{title}</h2>
          {projectsQuery.isPending ? (
            <p role="status" className="m-0 text-[13px] text-[#475569]">
              Memuat proyek dari server...
            </p>
          ) : projectsQuery.isError ? (
            <>
              <p role="alert" className="m-0 text-[13px] text-[#a11d12]">
                {projectsQuery.error instanceof Error
                  ? projectsQuery.error.message
                  : 'Gagal memuat proyek dari server.'}
              </p>
              <button type="button" className="tbc-btn tbc-btn-secondary" onClick={() => void projectsQuery.refetch()}>
                Coba lagi
              </button>
            </>
          ) : (
            <>
              <p className="m-0 text-[13px] text-[#475569]">
                Belum ada proyek aktif pada akun Anda. Buat proyek pertama untuk membuka tab ini.
              </p>
              <button type="button" className="tbc-btn tbc-btn-primary" onClick={() => setActiveTab('buat')}>
                Buat proyek baru
              </button>
            </>
          )}
        </div>
      </section>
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
              disabled={mappedProjects.length === 0}
              value={activeProject?.id ?? ''}
              onChange={(e) => handleSelectProject(e.target.value)}
            >
              {mappedProjects.length === 0 ? (
                <option value="">Belum ada proyek</option>
              ) : (
                mappedProjects.map((p) => (
                  <option key={p.id} value={p.id}>
                    #{p.id} · {p.title}
                  </option>
                ))
              )}
            </select>
          </div>

          {PROJECT_NAV.map(renderNavButton)}
        </nav>

        <div className="tbc-mobile-meta">
          <Link to="/" className="font-bold text-[#0b5b98]">Beranda</Link>
          <Link to="/login" className="font-bold text-[#0b5b98]">Akun</Link>
          <button type="button" className="font-bold text-[#475569]" onClick={handleRefreshAll}>
            Muat ulang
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
          <button type="button" className="tbc-rail-link" title={!sidebarOpen ? 'Muat ulang data' : undefined} onClick={handleRefreshAll}>
            <RefreshCw size={17} strokeWidth={1.9} className="tbc-nav-icon" aria-hidden="true" />
            <span className="tbc-nav-text">Muat ulang data</span>
          </button>
          {account && (
            <button
              type="button"
              className="tbc-rail-link"
              title={!sidebarOpen ? `Keluar (${account.name})` : undefined}
              onClick={() => accountAction.mutate({ type: 'logout' })}
            >
              <LogOut size={17} strokeWidth={1.9} className="tbc-nav-icon" aria-hidden="true" />
              <span className="tbc-nav-text">Keluar ({account.name})</span>
            </button>
          )}
        </div>
      </aside>

      <div className="tbc-main">
        <header className="tbc-topbar">
          <div className="tbc-topbar-title">
            <h1>{currentNav.label}</h1>
            <p>
              {isProjectScopedTab && activeProject
                ? `#${activeProject.id} · ${activeProject.title} (${activeProject.freelancerLabel})`
                : currentNav.subtitle}
            </p>
          </div>
          {isProjectScopedTab && activeProject && (
            <div className="tbc-metrics" aria-label="Ringkasan nilai proyek">
              <div className="tbc-metric-chip">
                <span className="tbc-metric-icon" aria-hidden="true">
                  <FileCheck2 size={15} strokeWidth={2.2} />
                </span>
                <div className="tbc-metric-copy">
                  <span className="tbc-metric-label">Kesepakatan {activeProject.agreementVersion}</span>
                  <strong>{formatRupiah(totalApprovedValue)}</strong>
                </div>
              </div>
              <div className="tbc-metric-chip">
                <span className="tbc-metric-icon" aria-hidden="true">
                  <RotateCcw size={15} strokeWidth={2.2} />
                </span>
                <div className="tbc-metric-copy">
                  <span className="tbc-metric-label">Sisa revisi</span>
                  <strong>{remainingRevisions}/{activeProject.revisionQuota}</strong>
                </div>
              </div>
            </div>
          )}
        </header>

        <main className="tbc-content">
          {activeTab === 'daftar' && (
            <ProjectsListTab
              projects={mappedProjects}
              activeProjectId={activeProject?.id ?? ''}
              isLoading={projectsQuery.isPending}
              errorMessage={
                projectsQuery.isError
                  ? projectsQuery.error instanceof Error
                    ? projectsQuery.error.message
                    : 'Gagal memuat daftar proyek.'
                  : null
              }
              onRetry={() => void projectsQuery.refetch()}
              onOpenProject={(id) => {
                setSelectedProjectId(Number(id))
                setActiveTab('proyek')
              }}
              onCreateNewClick={() => setActiveTab('buat')}
            />
          )}

          {activeTab === 'chat' && (
            activeProject ? (
              <ChatOfferTab
                key={activeProject.id}
                project={activeProject}
                rawOfferStatus={activeApiProject?.offer_status}
                offerBusy={offerBusy}
                onSelectProjectId={(id) => setSelectedProjectId(id)}
                onSendMessage={() => undefined}
                onToggleOfferItem={handleToggleOfferItem}
                onApproveOffer={handleApproveOffer}
                onRejectOffer={handleRejectOffer}
                onOpenPdfPreview={() => setPdfOpen(true)}
              />
            ) : (
              renderNoActiveProjectCard('Chat & Penawaran')
            )
          )}

          {activeTab === 'proyek' && (
            activeProject ? (
              <>
              {activeApiProject && account && <AgreementPanel projectId={activeApiProject.id} userId={account.id} milestones={activeApiProject.milestones} />}
              <ProjectApprovalTab
                key={activeProject.id}
                project={activeProject}
                busyMilestoneId={busyMilestoneId}
                onFundMilestone={handleFundMilestone}
                onApproveMilestone={handleApproveMilestone}
                onRequestRevision={handleRequestRevision}
                onRaiseDispute={handleRaiseDispute}
              />
              </>
            ) : (
              renderNoActiveProjectCard('Milestone & Persetujuan')
            )
          )}

          {activeTab === 'pengamat' && (
            activeProject ? (
              <ObserverPageTab
                key={activeProject.id}
                project={activeProject}
                onAskObserver={handleAskObserver}
              />
            ) : (
              renderNoActiveProjectCard('Pengamat Klien')
            )
          )}

          {activeTab === 'kandidat' && (
            <CandidateFinderTab
              activeProjectId={activeApiProjectId}
              activeProjectTitle={activeApiProject?.name ?? null}
              candidates={rawFreelancers}
              isLoading={freelancersQuery.isPending}
              errorMessage={
                freelancersQuery.isError
                  ? freelancersQuery.error instanceof Error
                    ? freelancersQuery.error.message
                    : 'Gagal memuat daftar freelancer.'
                  : null
              }
              busyUserId={busyUserId}
              onRetry={() => void freelancersQuery.refetch()}
              onFilterChange={setCandidateFilters}
              onToggleInvite={handleToggleInvite}
            />
          )}

          {activeTab === 'buat' && (
            <NewProjectTab
              isSubmitting={createProjectMut.isPending}
              onCreateDraftProject={handleCreateDraftProject}
            />
          )}

          {activeTab === 'profil' && (
            <CustomerProfileTab
              project={profileFallbackProject}
              onSaveProfile={setSavedProfile}
            />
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
                Setelah kedua pihak setuju, Anda atau freelancer dapat memilih pesan pelanggan untuk dianalisis Gemini bersama data kesepakatan, revisi, dan tarif. Agen tidak dapat menyetujui hasil atau melepas dana. Keputusan tetap milik Anda.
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

      {pdfOpen && activeApiProject && (
        <ProjectPdfModal project={activeApiProject} onClose={() => setPdfOpen(false)} />
      )}
    </div>
  )
}
