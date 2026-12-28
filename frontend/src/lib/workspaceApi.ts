import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type {
  ApprovalEvent,
  CandidateProfile,
  CustomerProfile,
  CustomerProjectState,
  MilestoneStatus,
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
}

export type WorkspaceEvent = {
  id: number
  version: string
  actor: string
  action: string
  created_at: string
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
  client_name: string
  freelancer_label: string
  has_freelancer: boolean
  created_at: string
  clauses: WorkspaceClause[]
  milestones: WorkspaceMilestone[]
  events: WorkspaceEvent[]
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

async function parseError(response: Response, fallback: string): Promise<string> {
  const info = await response.json().catch(() => null)
  return info?.error || fallback
}

async function postJson<T>(url: string, body?: unknown, fallback = 'Permintaan gagal.'): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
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
    staleTime: 10_000,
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
  }
}

export function useCreateWorkspaceProject() {
  const invalidate = useInvalidateProjects()
  return useMutation({
    mutationFn: (payload: CreateProjectPayload) =>
      postJson<{ id: number }>('/api/projects', payload, 'Gagal membuat proyek.'),
    onSuccess: invalidate,
  })
}

export function useInviteFreelancerById() {
  const invalidate = useInvalidateProjects()
  return useMutation({
    mutationFn: ({ projectId, freelancerId }: { projectId: number; freelancerId: number }) =>
      postJson<{ id: number }>(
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
      postJson<{ id: number }>(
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
      postJson<{ id: number; status: string }>(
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
      postJson<{ id: number; status: string }>(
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
      postJson<{ id: number; status: string }>(
        `/api/projects/${projectId}/milestones/${milestoneId}/approve`,
        {},
        'Gagal menyetujui milestone.',
      ),
    onSuccess: invalidate,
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
      postJson<{ id: number; status: string }>(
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
      postJson<{ id: number; status: string }>(
        `/api/projects/${projectId}/milestones/${milestoneId}/dispute`,
        { reason },
        'Gagal mencatat perbedaan pendapat.',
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
  'Didanai (simulasi)',
  'Menunggu tinjauan',
  'Perlu revisi',
  'Sengketa terbuka',
  'Disetujui',
]

function normalizeMilestoneStatus(raw: string): MilestoneStatus {
  return VALID_MILESTONE_STATUSES.includes(raw as MilestoneStatus)
    ? (raw as MilestoneStatus)
    : 'Menunggu pendanaan'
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
    agreementVersion: p.agreement_version || 'v1.0',
    baseValue: p.budget,
    approvedAddonValue: 0,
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
    })),
    approvals: p.events.map((ev) => ({
      id: String(ev.id),
      version: ev.version,
      actor: normalizeActor(ev.actor),
      action: ev.action,
      timestamp: formatEventTime(ev.created_at),
    })),
    messages: [],
    offerVersion: 1,
    offerStatus: 'Menunggu persetujuan Anda',
    offerItems: [],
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
