export type AdminModuleId =
  | 'overview'
  | 'ai-observability'
  | 'disputes'
  | 'audit'
  | 'benchmark'

export type AiAnalysisStatus =
  | 'menunggu_tinjauan'
  | 'tinjauan_manual'
  | 'indikasi_prompt_injection'
  | 'selesai_grounded'
  | 'sudah_ditinjau'
  | 'dieskalasi_mediasi'

export type AiFilterKey =
  | 'semua'
  | 'tinjauan_manual'
  | 'prompt_injection'
  | 'selesai'

export type ToolAccessLevel = 'READ' | 'KALKULATOR' | 'WRITE_TERBATAS'

export type ToolFunctionName =
  | 'ambil_kesepakatan_aktif'
  | 'ambil_riwayat_revisi'
  | 'ambil_tarif'
  | 'ambil_catatan_progres'
  | 'ambil_profil_freelancer'
  | 'hitung_penawaran'
  | 'simpan_rekomendasi'

export interface AllowedToolDefinition {
  name: ToolFunctionName
  access: ToolAccessLevel
  description: string
}

export interface AiAnalysisItem {
  id: string
  projectId: string
  projectName: string
  projectValueIdr: number
  userInternalId: string
  toolChain: ToolFunctionName[]
  toolSummary: string
  cycleLabel: string
  latencySeconds: number
  estimatedTokens: number
  status: AiAnalysisStatus
  timestamp: string
  scenarioSummary: string
  scenarioItems?: Array<{
    label: string
    classification: 'Revisi' | 'Tambahan' | 'Klarifikasi'
    amountIdr?: number
  }>
  sanitizedPayload: Record<string, string | number | boolean | string[] | null>
  promptInjectionSample?: {
    rawDetectedMessage: string
    systemTreatment: string
  }
}

export interface DailyTelemetryPoint {
  dayLabel: string
  analysesCount: number
  toolCallsCount: number
}

export interface RealtimeTelemetryPoint {
  id: number
  timeLabel: string
  toolCallsPerMin: number
  analysesPerMin: number
  avgLatencySec: number
}

export type TelemetryMetricMode = 'activity' | 'latency'

export type TelemetryIntervalMs = 1000 | 2000 | 5000

export interface StackHealthItem {
  id: string
  component: string
  statusLabel: string
  statusTone: 'healthy' | 'simulation'
  latencyLabel: string
}

export type DisputeStatus =
  | 'menunggu_tinjauan'
  | 'sedang_ditinjau'
  | 'menunggu_bukti'
  | 'terjadwal_diskusi'
  | 'selesai_disepakati'

export interface LockedClause {
  id: string
  title: string
  summary: string
}

export interface MilestoneEvidence {
  id: string
  label: string
  uploadedBy: string
}

export interface VersionDiffLine {
  field: string
  previousValue: string
  proposedValue: string
  status: 'unchanged' | 'changed' | 'added'
}

export interface ChronologyEntry {
  id: string
  dateLabel: string
  summary: string
}

export interface DisputeTicket {
  id: string
  projectId: string
  projectTitle: string
  clientInternalId: string
  freelancerInternalId: string
  status: DisputeStatus
  disputedValueIdr: number
  sourceAnalysisId?: string
  lockedClauses: LockedClause[]
  evidenceLinks: MilestoneEvidence[]
  versionDiff: {
    fromVersion: string
    toVersion: string
    rows: VersionDiffLine[]
  }
  clientClaim: string
  freelancerClaim: string
  chronology: ChronologyEntry[]
  mediatorNote: string
  updatedAt: string
}

export interface AgreementVersionEvent {
  version: string
  status: 'Disetujui' | 'Draf' | 'Digantikan'
  valueIdr: number
  timestamp: string
  approvedBy: string
  summary: string
}

export interface ProjectAuditRecord {
  id: string
  clientLabel: string
  clientInternalId: string
  freelancerInternalId: string
  activeVersion: string
  approvalStatus: 'Disetujui' | 'Menunggu Revisi' | 'Beda Pendapat' | 'Draf Aktif'
  activeValueIdr: number
  escrowStatus: string
  escrowHeldIdr: number
  latestPdfLabel: string
  timeline: AgreementVersionEvent[]
}

export interface SecurityAuditLog {
  id: string
  timestamp: string
  endpoint: string
  actorInternalId: string
  resourceContext: string
  httpStatus: 200 | 403 | 409
  decision: 'DIIZINKAN' | 'DITOLAK'
  reason: string
}

export interface BenchmarkCardItem {
  id: string
  title: string
  metricLabel: string
  detail: string
  progress?: {
    current: number
    total: number
  }
}

export interface ToastNotice {
  id: number
  message: string
  tone: 'info' | 'success' | 'warning'
}
