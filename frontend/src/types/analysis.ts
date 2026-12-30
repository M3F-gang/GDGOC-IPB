export type Recommendation = {
  agreement_version: string
  items: {
    request: string
    classification: 'Revisi' | 'Pekerjaan Tambahan' | 'Perlu Klarifikasi'
    reason: string
    clause_ref: string | null
    price_idr: number | null
  }[]
  total_additional_idr: number
  status: 'menunggu_tinjauan'
}

export type Analysis = {
  id: number
  message_id: number | null
  freelancer_id?: number
  state: 'queued' | 'running' | 'completed' | 'failed'
  progress: number
  result?: Recommendation
  error?: string
}

export type Agreement = {
  targets?: { id: number; title: string; freelancer_id: number }[]
  version: string
  enabled: boolean
  consent: boolean
  ready: boolean
  problem?: string
  clauses: { code: string; title: string; detail: string }[]
}
