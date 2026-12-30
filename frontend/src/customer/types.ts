export type CustomerTab =
  | 'daftar'
  | 'proyek'
  | 'chat'
  | 'pengamat'
  | 'kandidat'
  | 'buat'
  | 'profil'
  | 'favorit'
  | 'ulasan'
  | 'pembayaran'
  | 'penawaran'

export type MilestoneStatus =
  | 'Menunggu pendanaan'
  | 'Didanai (testnet)' | 'Dikembalikan' | 'Didanai (simulasi)'
  | 'Menunggu tinjauan'
  | 'Perlu revisi'
  | 'Sengketa terbuka'
  | 'Disetujui'

export type AgreementClause = {
  id: string
  code: string
  title: string
  detail: string
}

export type Milestone = {
  id: string
  title: string
  deliverable: string
  criteria: string
  amount: number
  dueDate: string
  status: MilestoneStatus
  evidenceUrl: string
  evidenceNote: string
  clientFeedback: string
  txHash?: string
  walletAddress?: string
  chainId?: number
  txVerifiedAt?: string | null
}

export type ApprovalEvent = {
  id: string
  version: string
  actor: 'Klien' | 'Freelancer' | 'Sistem'
  action: string
  timestamp: string
}

export type ChatMessage = {
  id: string
  sender: 'Klien' | 'Freelancer'
  text: string
  timestamp: string
  ambiguousPhrases: string[]
}

export type OfferItem = {
  id: string
  label: string
  clauseRef: string
  reason: string
  price: number
  selected: boolean
}

export type OfferStatus =
  | 'Menunggu persetujuan Anda'
  | 'Disetujui sebagian'
  | 'Disetujui semua'
  | 'Ditolak'

export type ProgressUpdate = {
  id: string
  title: string
  plainSummary: string
  milestoneRef: string
  createdAt: string
}

export type ObserverAnswer = {
  id: string
  question: string
  answer: string
  citations: string[]
  timestamp: string
}

export type CandidateProfile = {
  id: string
  displayName: string
  roleTitle: string
  experience: string
  skills: string[]
  budgetMin: number
  budgetMax: number
  availability: 'Tersedia' | 'Terbatas'
  portfolioNote: string
  invited: boolean
}

export type CustomerProfile = {
  displayName: string
  companyName: string
  email: string
  phone: string
  city: string
  preferredBudget: string
  notes: string
  avatarUrl: string
}

export type CustomerWorkspaceState = {
  activeProjectId: string
  projects: CustomerProjectState[]
  candidates: CandidateProfile[]
  profile: CustomerProfile
}

export type CustomerProjectState = {
  id: string
  title: string
  freelancerLabel: string
  freelancerWallet?: string
  clientWallet?: string
  agreementVersion: string
  baseValue: number
  approvedAddonValue: number
  revisionQuota: number
  revisionsUsed: number
  deadline: string
  agentConsentAccepted: boolean
  clauses: AgreementClause[]
  milestones: Milestone[]
  approvals: ApprovalEvent[]
  messages: ChatMessage[]
  offerVersion: number
  offerStatus: OfferStatus
  offerItems: OfferItem[]
  progressUpdates: ProgressUpdate[]
  observerHistory: ObserverAnswer[]
  candidates: CandidateProfile[]
  profile: CustomerProfile
}
