import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type {
  ApprovalEvent,
  CandidateProfile,
  CustomerProfile,
  CustomerProjectState,
  MilestoneStatus,
  OfferStatus,
} from '../customer/types'

export type WorkspaceClause = {
  id: number
  code: string
  title: string
  detail: string
}

export type WorkspaceMilestone = {
  id: number
  title: string
  deliverable: string
  criteria: string
  amount: number
  due_date: string
  status: string
  evidence_url: string
  evidence_note: string
  client_feedback: string
  tx_hash?: string
  wallet_address?: string
  chain_id?: number
  tx_verified_at?: string | null
}

export type WorkspaceEvent = {
  id: number
  version: string
  actor: string
  action: string
  created_at: string
}

export type WorkspaceOfferItem = {
  id: number
  label: string
  clause_ref: string
  reason: string
  price: number
  selected: boolean
}

export type WorkspaceProject = {
  id: number
  name: string
  category: string
  scope: string
  budget: number
  deadline: string
  revision_quota: number
  revisions_used: number
  agreement_version: string
  approved_addon_value: number
  offer_version: number
  offer_status: string
  client_name: string
  client_wallet?: string
  freelancer_label: string
  freelancer_wallet?: string
  has_freelancer: boolean
  created_at: string
  clauses: WorkspaceClause[]
  milestones: WorkspaceMilestone[]
  events: WorkspaceEvent[]
  offer_items: WorkspaceOfferItem[]
}

export type OpenProjectItem = {
  id: number
  name: string
  client_name: string
  category: string
  scope: string
  budget: number
  deadline: string
  revision_quota: number
  created_at: string
}

export type FreelancerDirectoryItem = {
  user_id: number
  display_name: string
  skills: string
  rate: number
  description: string
  portfolio_url: string
  invited: boolean
}

export type CreateProjectPayload = {
  name: string
  category: string
  scope: string
  budget: number
  deadline: string
  revision_quota: number
}

export type CreateOfferPayload = {
  projectId: number
  label: string
  clause_ref: string
  reason: string
  price: number
}

async function parseError(response: Response, fallback: string): Promise<string> {
  const info = await response.json().catch(() => null)
  return info?.error || fallback
}

async function sendJson<T>(
  method: 'POST' | 'PATCH' | 'PUT',
  url: string,
  body?: unknown,
  fallback = 'Permintaan gagal.',
): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body ?? {}),
  })
  if (!res.ok) throw new Error(await parseError(res, fallback))
  return (await res.json()) as T
}

export function useWorkspaceProjects(enabled: boolean) {
  return useQuery<WorkspaceProject[]>({
    queryKey: ['api', 'workspace', 'projects'],
    enabled,
    queryFn: async ({ signal }) => {
      const res = await fetch('/api/workspace/projects', { signal })
      if (!res.ok) throw new Error(await parseError(res, 'Gagal memuat daftar proyek.'))
      return res.json()
    },
    retry: false,
    staleTime: 4_000,
    refetchInterval: 5_000,
  })
}

export function useOpenProjects(enabled: boolean, category: string) {
  return useQuery<OpenProjectItem[]>({
    queryKey: ['api', 'open-projects', category],
    enabled,
    queryFn: async ({ signal }) => {
      const params = new URLSearchParams()
      if (category && category !== 'Semua') params.set('category', category)
      const qs = params.toString()
      const res = await fetch(`/api/open-projects${qs ? `?${qs}` : ''}`, { signal })
      if (!res.ok) throw new Error(await parseError(res, 'Gagal memuat proyek terbuka.'))
      return res.json()
    },
    retry: false,
    staleTime: 10_000,
  })
}

export function useFreelancers(
  enabled: boolean,
  params: { projectId?: number | null; q?: string; maxRate?: number },
) {
  const projectId = params.projectId ?? null
  const q = params.q?.trim() ?? ''
  const maxRate = params.maxRate && params.maxRate > 0 ? Math.floor(params.maxRate) : 0

  return useQuery<FreelancerDirectoryItem[]>({
    queryKey: ['api', 'freelancers', projectId, q, maxRate],
    enabled,
    queryFn: async ({ signal }) => {
      const sp = new URLSearchParams()
      if (projectId !== null) sp.set('project_id', String(projectId))
      if (q) sp.set('q', q)
      if (maxRate > 0) sp.set('max_rate', String(maxRate))
      const qs = sp.toString()
      const res = await fetch(`/api/freelancers${qs ? `?${qs}` : ''}`, { signal })
      if (!res.ok) throw new Error(await parseError(res, 'Gagal memuat daftar freelancer.'))
      return res.json()
    },
    retry: false,
    staleTime: 10_000,
  })
}

function useInvalidateProjects() {
  const qc = useQueryClient()
  return () => {
    void qc.invalidateQueries({ queryKey: ['api', 'workspace', 'projects'] })
    void qc.invalidateQueries({ queryKey: ['api', 'projects'] })
    void qc.invalidateQueries({ queryKey: ['api', 'open-projects'] })
    void qc.invalidateQueries({ queryKey: ['api', 'freelancers'] })
    void qc.invalidateQueries({ queryKey: ['api', 'milestone-history'] })
  }
}

export function useCreateWorkspaceProject() {
  const invalidate = useInvalidateProjects()
  return useMutation({
    mutationFn: (payload: CreateProjectPayload) =>
      sendJson<{ id: number }>('POST', '/api/projects', payload, 'Gagal membuat proyek.'),
    onSuccess: invalidate,
  })
}

export function useInviteFreelancerById() {
  const invalidate = useInvalidateProjects()
  return useMutation({
    mutationFn: ({ projectId, freelancerId }: { projectId: number; freelancerId: number }) =>
      sendJson<{ id: number }>(
        'POST',
        `/api/projects/${projectId}/members`,
        { freelancer_id: freelancerId },
        'Gagal mengundang freelancer.',
      ),
    onSuccess: invalidate,
  })
}

export function useRemoveFreelancerMember() {
  const invalidate = useInvalidateProjects()
  return useMutation({
    mutationFn: async ({ projectId, userId }: { projectId: number; userId: number }) => {
      const res = await fetch(`/api/projects/${projectId}/members/${userId}`, {
        method: 'DELETE',
      })
      if (!res.ok) throw new Error(await parseError(res, 'Gagal membatalkan undangan.'))
    },
    onSuccess: invalidate,
  })
}

export function useJoinOpenProject() {
  const invalidate = useInvalidateProjects()
  return useMutation({
    mutationFn: (projectId: number) =>
      sendJson<{ id: number }>(
        'POST',
        `/api/open-projects/${projectId}/join`,
        {},
        'Gagal mengambil proyek.',
      ),
    onSuccess: invalidate,
  })
}

export function useFundMilestone() {
  const invalidate = useInvalidateProjects()
  return useMutation({
    mutationFn: ({ projectId, milestoneId }: { projectId: number; milestoneId: number }) =>
      sendJson<{ id: number; status: string }>(
        'POST',
        `/api/projects/${projectId}/milestones/${milestoneId}/fund`,
        {},
        'Gagal mencatat pendanaan simulasi.',
      ),
    onSuccess: invalidate,
  })
}

export function useSubmitMilestoneProof() {
  const invalidate = useInvalidateProjects()
  return useMutation({
    mutationFn: ({
      projectId,
      milestoneId,
      evidenceUrl,
      evidenceNote,
    }: {
      projectId: number
      milestoneId: number
      evidenceUrl: string
      evidenceNote?: string
    }) =>
      sendJson<{ id: number; status: string; checkpoint_status?: string }>(
        'POST',
        `/api/projects/${projectId}/milestones/${milestoneId}/proof`,
        { evidence_url: evidenceUrl, evidence_note: evidenceNote ?? '' },
        'Gagal mengirim bukti hasil.',
      ),
    onSuccess: invalidate,
  })
}

export function useApproveMilestone() {
  const invalidate = useInvalidateProjects()
  return useMutation({
    mutationFn: ({ projectId, milestoneId }: { projectId: number; milestoneId: number }) =>
      sendJson<{ id: number; status: string }>(
        'POST',
        `/api/projects/${projectId}/milestones/${milestoneId}/approve`,
        {},
        'Gagal menyetujui milestone.',
      ),
    onSuccess: invalidate,
  })
}

export type VerifyMilestoneTxPayload = {
  projectId: number
  milestoneId: number
  tx_hash: string
  wallet_address: string
  chain_id: number
  action: 'fund' | 'release'
}

export type VerifyMilestoneTxResponse = {
  id: number
  status: string
  tx_hash: string
  wallet_address: string
  chain_id: number
  block_number: string
}

export function useVerifyMilestoneTx() {
  const invalidate = useInvalidateProjects()
  return useMutation({
    mutationFn: ({ projectId, milestoneId, ...body }: VerifyMilestoneTxPayload) =>
      sendJson<VerifyMilestoneTxResponse>(
        'POST',
        `/api/projects/${projectId}/milestones/${milestoneId}/crypto/verify`,
        body,
        'Gagal memverifikasi transaksi blockchain ke server.',
      ),
    onSuccess: invalidate,
  })
}

export function useMyWallet(enabled: boolean) {
  return useQuery<{ wallet_address: string; verified: boolean }>({
    queryKey: ['api', 'me', 'wallet'],
    enabled,
    queryFn: async ({ signal }) => {
      const res = await fetch('/api/me/wallet', { signal })
      if (!res.ok) throw new Error(await parseError(res, 'Gagal memuat alamat wallet.'))
      return res.json()
    },
    retry: false,
    staleTime: 10_000,
  })
}

export function useSaveWalletAddress() {
  const qc = useQueryClient()
  const invalidate = useInvalidateProjects()
  return useMutation({
    mutationFn: (walletAddress: string | {wallet_address: string; signature: string}) =>
      sendJson<{ wallet_address: string }>(
        'PUT',
        '/api/me/wallet',
        typeof walletAddress === 'string' ? { wallet_address: walletAddress } : walletAddress,
        'Gagal menyimpan alamat wallet.',
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['api', 'me', 'wallet'] })
      invalidate()
    },
  })
}

export function useRequestMilestoneRevision() {
  const invalidate = useInvalidateProjects()
  return useMutation({
    mutationFn: ({
      projectId,
      milestoneId,
      note,
    }: {
      projectId: number
      milestoneId: number
      note: string
    }) =>
      sendJson<{ id: number; status: string }>(
        'POST',
        `/api/projects/${projectId}/milestones/${milestoneId}/revision`,
        { note },
        'Gagal mengirim permintaan revisi.',
      ),
    onSuccess: invalidate,
  })
}

export function useDisputeMilestone() {
  const invalidate = useInvalidateProjects()
  return useMutation({
    mutationFn: ({
      projectId,
      milestoneId,
      reason,
    }: {
      projectId: number
      milestoneId: number
      reason: string
    }) =>
      sendJson<{ id: number; status: string }>(
        'POST',
        `/api/projects/${projectId}/milestones/${milestoneId}/dispute`,
        { reason },
        'Gagal mencatat perbedaan pendapat.',
      ),
    onSuccess: invalidate,
  })
}

export function useUpdateAgreement() {
  const invalidate = useInvalidateProjects()
  return useMutation({
    mutationFn: ({
      projectId,
      ...body
    }: {
      projectId: number
      category?: string
      scope?: string
      budget?: number
      deadline?: string
      revision_quota?: number
    }) =>
      sendJson<{ id: number; agreement_version: string }>(
        'PATCH',
        `/api/projects/${projectId}/agreement`,
        body,
        'Gagal memperbarui kesepakatan proyek.',
      ),
    onSuccess: invalidate,
  })
}

export function useCreateMilestone() {
  const invalidate = useInvalidateProjects()
  return useMutation({
    mutationFn: ({
      projectId,
      ...body
    }: {
      projectId: number
      title: string
      deliverable?: string
      criteria?: string
      amount: number
      due_date?: string
    }) =>
      sendJson<WorkspaceMilestone>(
        'POST',
        `/api/projects/${projectId}/milestones`,
        body,
        'Gagal menambahkan milestone.',
      ),
    onSuccess: invalidate,
  })
}

export function useUpdateMilestone() {
  const invalidate = useInvalidateProjects()
  return useMutation({
    mutationFn: ({
      projectId,
      milestoneId,
      ...body
    }: {
      projectId: number
      milestoneId: number
      title?: string
      deliverable?: string
      criteria?: string
      amount?: number
      due_date?: string
    }) =>
      sendJson<WorkspaceMilestone>(
        'PATCH',
        `/api/projects/${projectId}/milestones/${milestoneId}`,
        body,
        'Gagal memperbarui milestone.',
      ),
    onSuccess: invalidate,
  })
}

export function useDeleteMilestone() {
  const invalidate = useInvalidateProjects()
  return useMutation({
    mutationFn: async ({ projectId, milestoneId }: { projectId: number; milestoneId: number }) => {
      const res = await fetch(`/api/projects/${projectId}/milestones/${milestoneId}`, {
        method: 'DELETE',
      })
      if (!res.ok) throw new Error(await parseError(res, 'Gagal menghapus milestone.'))
    },
    onSuccess: invalidate,
  })
}

export function useCreateOfferItem() {
  const invalidate = useInvalidateProjects()
  return useMutation({
    mutationFn: ({ projectId, label, clause_ref, reason, price }: CreateOfferPayload) =>
      sendJson<WorkspaceOfferItem>(
        'POST',
        `/api/projects/${projectId}/offers`,
        { label, clause_ref, reason, price },
        'Gagal menambahkan item penawaran.',
      ),
    onSuccess: invalidate,
  })
}

export function useDeleteOfferItem() {
  const invalidate = useInvalidateProjects()
  return useMutation({
    mutationFn: async ({ projectId, offerId }: { projectId: number; offerId: number }) => {
      const res = await fetch(`/api/projects/${projectId}/offers/${offerId}`, {
        method: 'DELETE',
      })
      if (!res.ok) throw new Error(await parseError(res, 'Gagal menghapus item penawaran.'))
    },
    onSuccess: invalidate,
  })
}

export function useToggleOfferSelection() {
  const invalidate = useInvalidateProjects()
  return useMutation({
    mutationFn: ({
      projectId,
      offerId,
      selected,
    }: {
      projectId: number
      offerId: number
      selected: boolean
    }) =>
      sendJson<{ id: number; selected: boolean }>(
        'PATCH',
        `/api/projects/${projectId}/offers/${offerId}/select`,
        { selected },
        'Gagal memperbarui pilihan fitur.',
      ),
    onSuccess: invalidate,
  })
}

export function useApproveOffer() {
  const invalidate = useInvalidateProjects()
  return useMutation({
    mutationFn: (projectId: number) =>
      sendJson<{
        offer_version: number
        offer_status: string
        approved_addon_value: number
        agreement_version: string
      }>('POST', `/api/projects/${projectId}/offers/approve`, {}, 'Gagal menyetujui penawaran.'),
    onSuccess: invalidate,
  })
}

export function useRejectOffer() {
  const invalidate = useInvalidateProjects()
  return useMutation({
    mutationFn: (projectId: number) =>
      sendJson<{ offer_status: string }>(
        'POST',
        `/api/projects/${projectId}/offers/reject`,
        {},
        'Gagal menolak penawaran.',
      ),
    onSuccess: invalidate,
  })
}

export function formatEventTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']
  const hh = String(date.getHours()).padStart(2, '0')
  const mm = String(date.getMinutes()).padStart(2, '0')
  return `${date.getDate()} ${months[date.getMonth()] ?? ''} ${date.getFullYear()}, ${hh}:${mm}`
}

const VALID_MILESTONE_STATUSES: MilestoneStatus[] = [
  'Menunggu pendanaan',
  'Didanai (testnet)', 'Dikembalikan', 'Didanai (simulasi)',
  'Menunggu tinjauan',
  'Perlu revisi',
  'Sengketa terbuka',
  'Disetujui',
]

const VALID_OFFER_STATUSES: OfferStatus[] = [
  'Menunggu persetujuan Anda',
  'Disetujui sebagian',
  'Disetujui semua',
  'Ditolak',
]

function normalizeMilestoneStatus(raw: string): MilestoneStatus {
  return VALID_MILESTONE_STATUSES.includes(raw as MilestoneStatus)
    ? (raw as MilestoneStatus)
    : 'Menunggu pendanaan'
}

function normalizeOfferStatus(raw: string): OfferStatus {
  return VALID_OFFER_STATUSES.includes(raw as OfferStatus)
    ? (raw as OfferStatus)
    : 'Menunggu persetujuan Anda'
}

function normalizeActor(raw: string): ApprovalEvent['actor'] {
  if (raw === 'Freelancer' || raw === 'Sistem') return raw
  return 'Klien'
}

export function toCustomerProjectState(
  p: WorkspaceProject,
  candidates: CandidateProfile[],
  profile: CustomerProfile,
): CustomerProjectState {
  return {
    id: String(p.id),
    title: p.name,
    freelancerLabel: p.freelancer_label || 'Belum ditugaskan',
    freelancerWallet: p.freelancer_wallet || '',
    clientWallet: p.client_wallet || '',
    agreementVersion: p.agreement_version || 'v1.0',
    baseValue: p.budget,
    approvedAddonValue: p.approved_addon_value ?? 0,
    revisionQuota: p.revision_quota,
    revisionsUsed: p.revisions_used,
    deadline: p.deadline || 'Menyesuaikan',
    agentConsentAccepted: true,
    clauses: p.clauses.map((cl) => ({
      id: String(cl.id),
      code: cl.code,
      title: cl.title,
      detail: cl.detail,
    })),
    milestones: p.milestones.map((m) => ({
      id: String(m.id),
      title: m.title,
      deliverable: m.deliverable,
      criteria: m.criteria,
      amount: m.amount,
      dueDate: m.due_date,
      status: normalizeMilestoneStatus(m.status),
      evidenceUrl: m.evidence_url,
      evidenceNote: m.evidence_note,
      clientFeedback: m.client_feedback,
      txHash: m.tx_hash || '',
      walletAddress: m.wallet_address || '',
      chainId: m.chain_id || 0,
      txVerifiedAt: m.tx_verified_at ?? null,
    })),
    approvals: p.events.map((ev) => ({
      id: String(ev.id),
      version: ev.version,
      actor: normalizeActor(ev.actor),
      action: ev.action,
      timestamp: formatEventTime(ev.created_at),
    })),
    messages: [],
    offerVersion: p.offer_version || 1,
    offerStatus: normalizeOfferStatus(p.offer_status),
    offerItems: (p.offer_items ?? []).map((item) => ({
      id: String(item.id),
      label: item.label,
      clauseRef: item.clause_ref,
      reason: item.reason,
      price: item.price,
      selected: item.selected,
    })),
    progressUpdates: p.events.slice(0, 6).map((ev) => ({
      id: String(ev.id),
      title: ev.actor,
      plainSummary: ev.action,
      milestoneRef: ev.version,
      createdAt: formatEventTime(ev.created_at),
    })),
    observerHistory: [],
    candidates,
    profile,
  }
}

export function toCandidateProfile(item: FreelancerDirectoryItem): CandidateProfile {
  const skills = item.skills
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)

  return {
    id: String(item.user_id),
    displayName: item.display_name,
    roleTitle: 'Freelancer Terdaftar',
    experience: item.description,
    skills: skills.length > 0 ? skills : ['Web Development'],
    budgetMin: item.rate,
    budgetMax: item.rate,
    availability: 'Tersedia',
    portfolioNote: item.portfolio_url,
    invited: item.invited,
  }
}
