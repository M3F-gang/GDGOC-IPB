import { useEffect, useMemo, useState } from 'react'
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
  ScanEye,
  Search,
  Star,
  UserCircle2,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { useProfile } from '../accounts'
import { TrustBridgeLogo } from '../components/brand/TrustBridgeLogo'
import AgreementPanel from '../components/workspace/AgreementPanel'
import ProjectPdfModal from '../components/workspace/ProjectPdfModal'
import WalletConnectControl from '../components/workspace/WalletConnectControl'
import { shortenAddress, txExplorerUrl } from '../lib/web3Config'
import {
  toCandidateProfile,
  toCustomerProjectState,
  useApproveMilestone,
  useApproveOffer,
  useCreateMilestone,
  useCreateWorkspaceProject,
  useDeleteMilestone,
  useDisputeMilestone,
  useFreelancers,
  useFundMilestone,
  useInviteFreelancerById,
  useRejectOffer,
  useRemoveFreelancerMember,
  useRequestMilestoneRevision,
  useToggleOfferSelection,
  useUpdateAgreement,
  useUpdateMilestone,
  useWorkspaceProjects,
  type FreelancerDirectoryItem,
} from '../lib/workspaceApi'
import {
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
  ObserverAnswer,
} from './types'
import './customer.css'

const PROFILE_STORAGE_KEY = 'trustbridge-customer-profile-v1'
const NOTICE_KEY = 'trustbridge-customer-ai-notice-seen'
const READ_COUNTS_KEY = 'trustbridge-customer-read-counts-v1'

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
    subtitle: 'Kelola seluruh proyek aktif dan selesai milik Anda.',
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
    subtitle: 'Temukan freelancer terdaftar beserta keahlian dan tarif dasarnya.',
    icon: Search,
  },
  {
    key: 'penawaran',
    id: 'penawaran',
    label: 'Penawaran Masuk',
    subtitle: 'Lihat, bandingkan, dan pilih penawaran kandidat untuk proyek Anda.',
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
    key: 'pengamat',
    id: 'pengamat',
    label: 'Pengamat Klien',
    subtitle: 'Ringkasan progres repository & milestone dalam bahasa awam.',
    icon: ScanEye,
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

function loadReadCounts(): Record<string, number> {
  try {
    const raw = window.localStorage.getItem(READ_COUNTS_KEY)
    return raw ? (JSON.parse(raw) as Record<string, number>) : {}
  } catch {
    return {}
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
  const isLoggedIn = Boolean(account)

  const [activeTab, setActiveTab] = useState<CustomerTab>('daftar')
  const [selectedProjectId, setSelectedProjectId] = useState<number | null>(null)
  const [candidateFilters, setCandidateFilters] = useState({ q: '', maxRate: 0 })
  const [observerByProject, setObserverByProject] = useState<Record<string, ObserverAnswer[]>>({})
  const [savedProfile, setSavedProfile] = useState<CustomerProfile>(loadSavedProfile)
  const [readCounts, setReadCounts] = useState<Record<string, number>>(loadReadCounts)
  const [searchQuery, setSearchQuery] = useState('')
  const [pdfOpen, setPdfOpen] = useState(false)
  const [busyMilestoneId, setBusyMilestoneId] = useState<string | null>(null)
  const [busyUserId, setBusyUserId] = useState<number | null>(null)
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

  const freelancersQuery = useFreelancers(isLoggedIn, {
    projectId: activeApiProjectId,
    q: candidateFilters.q,
    maxRate: candidateFilters.maxRate,
  })
  const rawFreelancers = useMemo(() => freelancersQuery.data ?? [], [freelancersQuery.data])

  const createProjectMut = useCreateWorkspaceProject()
  const updateAgreementMut = useUpdateAgreement()
  const createMilestoneMut = useCreateMilestone()
  const updateMilestoneMut = useUpdateMilestone()
  const deleteMilestoneMut = useDeleteMilestone()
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
    if (!activeApiProjectId) return
    let cancelled = false
    const key = String(activeApiProjectId)
    fetch(`/api/projects/${activeApiProjectId}/repository/observations`)
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (cancelled || !data || !Array.isArray(data.answers)) return
        const server: ObserverAnswer[] = data.answers.map(
          (item: {
            id: number
            question: string
            answer: string
            citations?: string[]
            created_at: string
          }) => ({
            id: `obs-${item.id}`,
            question: item.question,
            answer: item.answer,
            citations: Array.isArray(item.citations) ? item.citations : [],
            timestamp: formatShortTime(item.created_at),
          }),
        )
        setObserverByProject((prev) => {
          const local = prev[key] ?? []
          const serverIds = new Set(server.map((item) => item.id))
          return {
            ...prev,
            [key]: [...local.filter((item) => !serverIds.has(item.id)), ...server],
          }
        })
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [activeApiProjectId])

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
    try {
      window.localStorage.setItem(READ_COUNTS_KEY, JSON.stringify(readCounts))
    } catch {
      // Abaikan jika localStorage diblokir browser.
    }
  }, [readCounts])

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

  function markThreadRead(projectId: string, msgCount: number) {
    setReadCounts((prev) =>
      (prev[projectId] ?? 0) >= msgCount ? prev : { ...prev, [projectId]: msgCount },
    )
  }

  const effectiveProfile: CustomerProfile = useMemo(() => {
    if (!account) return savedProfile
    return {
      ...savedProfile,
      displayName:
        savedProfile.displayName && savedProfile.displayName !== INITIAL_WORKSPACE_STATE.profile.displayName
          ? savedProfile.displayName
          : account.name,
      email:
        savedProfile.email && savedProfile.email !== INITIAL_WORKSPACE_STATE.profile.email
          ? savedProfile.email
          : account.email,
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

  const fallbackProject: CustomerProjectState = activeProject ?? {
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
  const totalUnreadMessages = mappedProjects.reduce(
    (sum, p) => sum + Math.max(0, p.messages.length - (readCounts[p.id] ?? 0)),
    0,
  )
  const totalNotifications = pendingOfferCount + pendingReviewCount
  const isProjectScopedTab = activeTab === 'chat' || activeTab === 'proyek' || activeTab === 'pengamat'
  const currentNav =
    ALL_NAV.find((n) => n.id === activeTab) ??
    (activeTab === 'profil'
      ? {
          key: 'profil',
          id: 'profil' as CustomerTab,
          label: 'Profil Saya',
          subtitle: 'Kelola informasi akun dan preferensi Anda sebagai pelanggan.',
          icon: UserCircle2,
        }
      : PRIMARY_NAV[0])

  const displayName = effectiveProfile.displayName.trim() || 'Pelanggan'
  const firstName = displayName.split(/\s+/)[0]
  const initials = displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')

  function handleSelectProject(projectIdStr: string) {
    const parsed = Number(projectIdStr)
    if (Number.isFinite(parsed) && parsed > 0) setSelectedProjectId(parsed)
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

  async function handleUpdateAgreement(body: {
    scope: string
    budget: number
    deadline: string
    revision_quota: number
  }) {
    if (!activeApiProjectId) throw new Error('Buat proyek terlebih dahulu.')
    await updateAgreementMut.mutateAsync({ projectId: activeApiProjectId, ...body })
  }

  async function handleCreateMilestone(body: {
    title: string
    deliverable: string
    criteria: string
    amount: number
    due_date: string
  }) {
    if (!activeApiProjectId) throw new Error('Buat proyek terlebih dahulu.')
    await createMilestoneMut.mutateAsync({ projectId: activeApiProjectId, ...body })
  }

  async function handleUpdateMilestone(
    milestoneId: string,
    body: {
      title: string
      deliverable: string
      criteria: string
      amount?: number
      due_date: string
    },
  ) {
    if (!activeApiProjectId) throw new Error('Buat proyek terlebih dahulu.')
    await updateMilestoneMut.mutateAsync({
      projectId: activeApiProjectId,
      milestoneId: Number(milestoneId),
      ...body,
    })
  }

  async function handleDeleteMilestone(milestoneId: string) {
    if (!activeApiProjectId) throw new Error('Buat proyek terlebih dahulu.')
    await deleteMilestoneMut.mutateAsync({
      projectId: activeApiProjectId,
      milestoneId: Number(milestoneId),
    })
  }

  async function handleAskObserver(question: string) {
    if (!activeProject || !activeApiProjectId) {
      throw new Error('Pilih proyek terlebih dahulu.')
    }
    const response = await fetch(`/api/projects/${activeApiProjectId}/repository/observe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question }),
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
    const citations =
      Array.isArray(data.citations) && data.citations.length > 0
        ? data.citations
        : fallbackCitations
    const entry: ObserverAnswer = {
      id: data.id ? `obs-${data.id}` : 'obs-' + Date.now(),
      question,
      answer: data.answer,
      citations,
      timestamp: formatNowShort(),
    }
    setObserverByProject((prev) => ({
      ...prev,
      [activeProject.id]: [entry, ...(prev[activeProject.id] ?? [])],
    }))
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

  function handleToggleInviteById(candidateId: string) {
    const target = rawFreelancers.find((f) => String(f.user_id) === candidateId)
    if (target) void handleToggleInvite(target)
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

  function renderNavButton(item: NavEntry) {
    const Icon = item.icon
    const count =
      item.key === 'proyek-saya'
        ? mappedProjects.length
        : item.key === 'penawaran'
          ? mappedCandidates.length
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
          if (item.key === 'pesan' && activeProject) {
            markThreadRead(activeProject.id, activeProject.messages.length)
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
        {count > 0 && <span className="tbc-nav-count is-neutral">{count}</span>}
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
                : isProjectScopedTab && activeProject
                  ? `#${activeProject.id} · ${activeProject.title} (${activeProject.freelancerLabel})`
                  : currentNav.subtitle}
            </p>
          </div>

          <div className="tbc-topbar-right">
            {isProjectScopedTab && activeProject ? (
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

            <WalletConnectControl enabled={isLoggedIn} roleHint="client" />

            <button
              type="button"
              className="tbc-icon-btn"
              aria-label={`Notifikasi (${totalNotifications} perlu ditinjau)`}
              onClick={() => setActiveTab(pendingOfferCount > 0 ? 'penawaran' : 'proyek')}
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
                {effectiveProfile.avatarUrl ? (
                  <img src={effectiveProfile.avatarUrl} alt="" />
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
              projects={mappedProjects}
              activeProjectId={activeProject?.id ?? ''}
              searchQuery={searchQuery}
              isLoading={projectsQuery.isPending}
              errorMessage={
                projectsQuery.isError
                  ? projectsQuery.error instanceof Error
                    ? projectsQuery.error.message
                    : 'Gagal memuat proyek dari server.'
                  : null
              }
              onRetry={() => void projectsQuery.refetch()}
              onOpenProject={(id) => {
                handleSelectProject(id)
                setActiveTab('proyek')
              }}
              onChatProject={(id) => {
                handleSelectProject(id)
                setActiveTab('chat')
              }}
              onCreateNewClick={() => setActiveTab('buat')}
              onFindCandidatesClick={() => setActiveTab('kandidat')}
              onViewOffersClick={() => setActiveTab('penawaran')}
            />
          )}

          {activeTab === 'penawaran' && (
            <OffersInboxTab
              project={fallbackProject}
              projects={mappedProjects}
              onSelectProject={handleSelectProject}
              onToggleInvite={handleToggleInviteById}
              onOpenChat={() => setActiveTab('chat')}
              onManageProject={() => setActiveTab('proyek')}
            />
          )}

          {activeTab === 'chat' && (
            <ChatOfferTab
              project={fallbackProject}
              projects={mappedProjects}
              readCounts={readCounts}
              rawOfferStatus={activeApiProject?.offer_status}
              offerBusy={offerBusy}
              onMarkThreadRead={markThreadRead}
              onSelectProject={handleSelectProject}
              onSelectProjectId={(id) => setSelectedProjectId(id)}
              onOpenDetail={() => setActiveTab('proyek')}
              onSendMessage={() => {}}
              onToggleOfferItem={handleToggleOfferItem}
              onApproveOffer={handleApproveOffer}
              onRejectOffer={handleRejectOffer}
              onOpenPdfPreview={() => setPdfOpen(true)}
            />
          )}

          {activeTab === 'proyek' && (
            <>
              <ProjectApprovalTab
                key={fallbackProject.id}
                project={fallbackProject}
                projects={mappedProjects}
                rawScope={activeApiProject?.scope}
                rawDeadline={activeApiProject?.deadline}
                busyMilestoneId={busyMilestoneId}
                crudBusy={
                  updateAgreementMut.isPending ||
                  createMilestoneMut.isPending ||
                  updateMilestoneMut.isPending ||
                  deleteMilestoneMut.isPending
                }
                onSelectProject={handleSelectProject}
                onFundMilestone={handleFundMilestone}
                onApproveMilestone={handleApproveMilestone}
                onRequestRevision={handleRequestRevision}
                onRaiseDispute={handleRaiseDispute}
                onUpdateAgreement={activeApiProjectId ? handleUpdateAgreement : undefined}
                onCreateMilestone={activeApiProjectId ? handleCreateMilestone : undefined}
                onUpdateMilestone={activeApiProjectId ? handleUpdateMilestone : undefined}
                onDeleteMilestone={activeApiProjectId ? handleDeleteMilestone : undefined}
              />
              {activeApiProject && account && (
                <AgreementPanel
                  projectId={activeApiProject.id}
                  userId={account.id}
                  milestones={activeApiProject.milestones}
                />
              )}
            </>
          )}

          {activeTab === 'pengamat' && activeProject && (
            <ObserverPageTab key={activeProject.id} project={activeProject} onAskObserver={handleAskObserver} />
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
                    : 'Gagal memuat direktori freelancer.'
                  : null
              }
              busyUserId={busyUserId}
              onRetry={() => void freelancersQuery.refetch()}
              onFilterChange={setCandidateFilters}
              onToggleInvite={handleToggleInvite}
              onOpenChat={() => setActiveTab('chat')}
            />
          )}

          {activeTab === 'buat' && (
            <NewProjectTab onCreateDraftProject={handleCreateDraftProject} />
          )}

          {activeTab === 'profil' && (
            <CustomerProfileTab
              project={fallbackProject}
              projects={mappedProjects}
              onSaveProfile={setSavedProfile}
            />
          )}

          {activeTab === 'pembayaran' && (
            <section className="tbc-surface">
              <div className="tbc-surface-head">
                <div>
                  <h2>Pembayaran (#{fallbackProject.id})</h2>
                  <p>Catatan dana simulasi per milestone pada proyek {fallbackProject.title}.</p>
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
                    {fallbackProject.milestones.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="text-[#475569]">Belum ada milestone pada proyek ini.</td>
                      </tr>
                    ) : (
                      fallbackProject.milestones.map((m) => (
                        <tr key={m.id}>
                          <td><strong>{m.title}</strong></td>
                          <td>{m.dueDate}</td>
                          <td>
                            <span className={m.status === 'Disetujui' ? 'tbc-status tbc-status-ok' : m.status === 'Sengketa terbuka' ? 'tbc-status tbc-status-danger' : 'tbc-status tbc-status-info'}>
                              {m.status}
                            </span>
                            {m.txHash && (
                              <a
                                href={txExplorerUrl(m.chainId, m.txHash)}
                                target="_blank"
                                rel="noreferrer"
                                className="block mt-1 text-[11.5px] font-semibold text-[#006b82] underline"
                              >
                                Tx {shortenAddress(m.txHash)}
                              </a>
                            )}
                          </td>
                          <td><strong>{formatRupiah(m.amount)}</strong></td>
                        </tr>
                      ))
                    )}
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
                {mappedCandidates.filter((c) => c.invited).length === 0 ? (
                  <p className="m-0 text-[13px] text-[#475569]">
                    Belum ada freelancer yang disimpan atau diundang.
                  </p>
                ) : (
                  <div className="tbc-projects-list">
                    {mappedCandidates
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
                            onClick={() => handleToggleInviteById(c.id)}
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
                {mappedProjects.filter((p) => p.milestones.length > 0 && p.milestones.every((m) => m.status === 'Disetujui')).length === 0 ? (
                  <p className="m-0 text-[13px] text-[#475569]">
                    Belum ada proyek yang selesai untuk diberi ulasan.
                  </p>
                ) : (
                  <div className="tbc-projects-list">
                    {mappedProjects
                      .filter((p) => p.milestones.length > 0 && p.milestones.every((m) => m.status === 'Disetujui'))
                      .map((p) => (
                        <div key={p.id} className="tbc-proj-card">
                          <span className="tbc-proj-glyph is-violet" aria-hidden="true">
                            <Star size={18} strokeWidth={2} />
                          </span>
                          <div className="tbc-proj-info">
                            <h3>{p.title}</h3>
                            <p className="tbc-proj-meta">#{p.id} · {p.freelancerLabel}</p>
                          </div>
                          <span className="tbc-status tbc-status-ok">Selesai</span>
                          <button
                            type="button"
                            className="tbc-btn tbc-btn-secondary tbc-btn-sm"
                            onClick={() => {
                              handleSelectProject(p.id)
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

      {pdfOpen && activeApiProject && (
        <ProjectPdfModal
          project={activeApiProject}
          onClose={() => setPdfOpen(false)}
        />
      )}
    </div>
  )
}
