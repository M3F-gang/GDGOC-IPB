import { useState, type FormEvent } from 'react'
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  FolderKanban,
  Info,
  Lock,
  MessageSquare,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { formatRupiah } from '../data'
import type { CustomerProjectState, Milestone, MilestoneStatus } from '../types'

type Props = {
  project: CustomerProjectState
  projects?: CustomerProjectState[]
  busyMilestoneId?: string | null
  onSelectProject?: (projectId: string) => void
  onFundMilestone: (milestoneId: string) => Promise<void>
  onApproveMilestone: (milestoneId: string) => Promise<void>
  onRequestRevision: (milestoneId: string, note: string) => Promise<void>
  onRaiseDispute: (milestoneId: string, reason: string) => Promise<void>
}

function statusClass(status: MilestoneStatus): string {
  if (status === 'Disetujui') return 'tbc-status tbc-status-ok'
  if (status === 'Sengketa terbuka') return 'tbc-status tbc-status-danger'
  if (status === 'Menunggu tinjauan' || status === 'Perlu revisi') {
    return 'tbc-status tbc-status-warn'
  }
  if (status === 'Didanai (simulasi)') return 'tbc-status tbc-status-info'
  return 'tbc-status tbc-status-muted'
}

function splitCriteria(milestone: Milestone): string[] {
  return milestone.criteria
    .split(/[,;]+/)
    .map((item) => item.trim())
    .filter(Boolean)
}

function getDefaultMilestoneId(milestones: Milestone[]): string {
  const pending = milestones.find((m) => m.status === 'Menunggu tinjauan')
  if (pending) return pending.id
  const active = milestones.find((m) => m.status === 'Didanai (simulasi)')
  if (active) return active.id
  return milestones[0]?.id ?? ''
}

export default function ProjectApprovalTab({
  project,
  projects,
  busyMilestoneId = null,
  onSelectProject,
  onFundMilestone,
  onApproveMilestone,
  onRequestRevision,
  onRaiseDispute,
}: Props) {
  const [selectedId, setSelectedId] = useState<string>(() =>
    getDefaultMilestoneId(project.milestones),
  )
  const [activeAction, setActiveAction] = useState<{
    milestoneId: string
    kind: 'revisi' | 'sengketa'
  } | null>(null)
  const [refTab, setRefTab] = useState<'klausul' | 'riwayat'>('klausul')
  const [reasonText, setReasonText] = useState('')
  const [errorMsg, setErrorMsg] = useState('')
  const [feedback, setFeedback] = useState('')

  const selectedIndex = Math.max(
    0,
    project.milestones.findIndex((m) => m.id === selectedId),
  )
  const milestone = project.milestones[selectedIndex] ?? project.milestones[0]

  const reviewCount = project.milestones.filter(
    (m) => m.status === 'Menunggu tinjauan',
  ).length
  const inProgressCount = project.milestones.filter(
    (m) => m.status === 'Didanai (simulasi)' || m.status === 'Perlu revisi',
  ).length
  const approvedCount = project.milestones.filter(
    (m) => m.status === 'Disetujui',
  ).length
  const totalCount = project.milestones.length
  const progressPct = totalCount > 0 ? Math.round((approvedCount / totalCount) * 100) : 0
  const remainingRevisions = Math.max(0, project.revisionQuota - project.revisionsUsed)

  const criteriaItems = milestone ? splitCriteria(milestone) : []
  const hasEvidence = Boolean(milestone?.evidenceUrl || milestone?.evidenceNote)
  const isDone = milestone?.status === 'Disetujui'
  const isAllDone = totalCount > 0 && approvedCount === totalCount
  const isBusy = milestone ? busyMilestoneId === milestone.id : false

  async function handleFund(m: Milestone) {
    setErrorMsg('')
    setFeedback('')
    try {
      await onFundMilestone(m.id)
      setFeedback(`Pendanaan simulasi ${formatRupiah(m.amount)} dicatat untuk ${m.title}.`)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mencatat pendanaan.')
    }
  }

  async function handleApprove(m: Milestone) {
    setErrorMsg('')
    setFeedback('')
    try {
      await onApproveMilestone(m.id)
      setFeedback(`${m.title} disetujui. Pelepasan dana simulasi ${formatRupiah(m.amount)} dicatat.`)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyetujui milestone.')
    }
  }

  async function handleSubmitAction(event: FormEvent) {
    event.preventDefault()
    if (!activeAction) return
    const clean = reasonText.trim()
    if (!clean) {
      setErrorMsg('Tuliskan alasan atau poin yang perlu diperbaiki terlebih dahulu.')
      return
    }
    setErrorMsg('')
    setFeedback('')
    try {
      if (activeAction.kind === 'revisi') {
        await onRequestRevision(activeAction.milestoneId, clean)
        setFeedback('Permintaan revisi dikirim dan tercatat pada riwayat proyek.')
      } else {
        await onRaiseDispute(activeAction.milestoneId, clean)
        setFeedback('Perbedaan pendapat dicatat beserta bukti. Menunggu peninjauan manusia.')
      }
      setActiveAction(null)
      setReasonText('')
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memproses tindakan milestone.')
    }
  }

  function goToMilestone(index: number) {
    const target = project.milestones[index]
    if (!target) return
    setSelectedId(target.id)
    setActiveAction(null)
    setErrorMsg('')
  }

  if (!milestone) {
    return (
      <section className="tbc-surface tbc-surface-pad">
        <p className="m-0 text-[13px] text-[#475569]">
          Belum ada milestone pada proyek ini.
        </p>
      </section>
    )
  }

  return (
    <div className="tbc-ms-wrap">
      <div className="tbc-ms-top-grid">
        <div className="tbc-ms-project-card">
          <span className="tbc-ms-project-icon" aria-hidden="true">
            <FolderKanban size={20} strokeWidth={2} />
          </span>
          <div className="tbc-ms-project-meta">
            {projects && projects.length > 1 && onSelectProject ? (
              <select
                aria-label="Pilih proyek aktif"
                className="tbc-ms-project-select"
                value={project.id}
                onChange={(e) => onSelectProject(e.target.value)}
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title} · #{p.id}
                  </option>
                ))}
              </select>
            ) : (
              <strong>
                {project.title} · #{project.id}
              </strong>
            )}
            <span>Freelancer: {project.freelancerLabel}</span>
          </div>
          <span className={isAllDone ? 'tbc-status tbc-status-ok' : 'tbc-status tbc-status-info'}>
            {isAllDone ? 'Selesai' : 'Dalam Proses'}
          </span>
        </div>

        <div className="tbc-ms-stat">
          <span className="tbc-ms-stat-icon is-amber" aria-hidden="true">
            <Clock size={18} strokeWidth={2.2} />
          </span>
          <div>
            <span>Menunggu Review</span>
            <strong>{reviewCount}</strong>
          </div>
        </div>

        <div className="tbc-ms-stat">
          <span className="tbc-ms-stat-icon is-blue" aria-hidden="true">
            <Play size={17} strokeWidth={2.2} />
          </span>
          <div>
            <span>Sedang Dikerjakan</span>
            <strong>{inProgressCount}</strong>
          </div>
        </div>

        <div className="tbc-ms-stat">
          <span className="tbc-ms-stat-icon is-green" aria-hidden="true">
            <CheckCircle2 size={18} strokeWidth={2.2} />
          </span>
          <div>
            <span>Disetujui</span>
            <strong>{approvedCount}</strong>
          </div>
        </div>
      </div>

      {feedback && (
        <p role="status" className="tbc-notice-ok m-0">
          {feedback}
        </p>
      )}
      {errorMsg && !activeAction && (
        <p role="alert" className="tbc-notice-err m-0">
          {errorMsg}
        </p>
      )}

      <div className="tbc-ms-main">
        <aside className="tbc-surface tbc-ms-sidebar" aria-label="Daftar progres milestone">
          <div className="tbc-ms-sidebar-head">
            <h2>Progres Milestone</h2>
            <span>
              {approvedCount}/{totalCount} disetujui ({progressPct}%)
            </span>
          </div>
          <div className="tbc-mini-bar" aria-hidden="true">
            <div className="tbc-mini-bar-fill" style={{ width: `${progressPct}%` }} />
          </div>

          <ol className="tbc-ms-timeline">
            {project.milestones.map((m, idx) => {
              const selected = m.id === milestone.id
              const done = m.status === 'Disetujui'
              const warn = m.status === 'Menunggu tinjauan' || m.status === 'Perlu revisi'
              const err = m.status === 'Sengketa terbuka'

              return (
                <li key={m.id} className="tbc-ms-timeline-item">
                  <span
                    className={`tbc-ms-dot ${
                      done ? 'is-done' : err ? 'is-err' : warn ? 'is-warn' : ''
                    }`}
                    aria-hidden="true"
                  >
                    {done ? (
                      <Check size={12} strokeWidth={3} />
                    ) : warn ? (
                      <Clock size={12} strokeWidth={2.5} />
                    ) : err ? (
                      <AlertTriangle size={11} strokeWidth={2.5} />
                    ) : null}
                  </span>

                  <button
                    type="button"
                    className={selected ? 'tbc-ms-item-card is-selected' : 'tbc-ms-item-card'}
                    aria-current={selected ? 'step' : undefined}
                    onClick={() => goToMilestone(idx)}
                  >
                    <div className="tbc-ms-item-top">
                      <strong>{m.title}</strong>
                      <span className={statusClass(m.status)}>{m.status}</span>
                    </div>
                    <p className="tbc-ms-item-sub">Tenggat: {m.dueDate}</p>
                    <div className="tbc-ms-item-foot">
                      <span>
                        Nilai: <strong>{formatRupiah(m.amount)}</strong>
                      </span>
                      <ChevronRight size={15} aria-hidden="true" />
                    </div>
                  </button>
                </li>
              )
            })}
          </ol>
        </aside>

        <section className="tbc-surface tbc-ms-detail" aria-labelledby="ms-detail-heading">
          <div className="tbc-ms-detail-head">
            <div>
              <h2 id="ms-detail-heading">
                Review Hasil Milestone {selectedIndex + 1}
              </h2>
              <p>{milestone.title}</p>
            </div>
            <div className="tbc-ms-pager">
              <span>
                Milestone {selectedIndex + 1} dari {totalCount}
              </span>
              <button
                type="button"
                className="tbc-ms-page-btn"
                aria-label="Milestone sebelumnya"
                disabled={selectedIndex <= 0}
                onClick={() => goToMilestone(selectedIndex - 1)}
              >
                <ChevronLeft size={16} />
              </button>
              <button
                type="button"
                className="tbc-ms-page-btn"
                aria-label="Milestone berikutnya"
                disabled={selectedIndex >= totalCount - 1}
                onClick={() => goToMilestone(selectedIndex + 1)}
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>

          <div className="tbc-ms-detail-body">
            <div className="tbc-ms-col">
              <div className="tbc-ms-block">
                <div className="tbc-ms-block-head">
                  <h3>Kriteria Penerimaan</h3>
                  <span className="tbc-chip">
                    {criteriaItems.length > 0 ? `${criteriaItems.length} poin` : '1 poin'}
                  </span>
                </div>
                <p className="tbc-ms-deliverable">
                  <strong>Hasil kerja:</strong> {milestone.deliverable}
                </p>
                <ul className="tbc-ms-criteria-list">
                  {(criteriaItems.length > 0 ? criteriaItems : [milestone.criteria]).map((item) => (
                    <li key={item}>
                      <span
                        className={isDone || hasEvidence ? 'tbc-ms-check is-on' : 'tbc-ms-check'}
                        aria-hidden="true"
                      >
                        {(isDone || hasEvidence) && <Check size={11} strokeWidth={3} />}
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="tbc-ms-block">
                <div className="tbc-ms-block-head">
                  <h3>Bukti Hasil Pekerjaan</h3>
                  <span className="tbc-chip">{milestone.evidenceUrl ? '1 tautan' : '0 tautan'}</span>
                </div>
                {milestone.evidenceUrl ? (
                  <a
                    href={milestone.evidenceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="tbc-ms-evidence-link"
                  >
                    <ExternalLink size={16} aria-hidden="true" />
                    <span className="truncate">{milestone.evidenceUrl}</span>
                  </a>
                ) : (
                  <p className="m-0 text-[13px] text-[#64748b]">
                    Freelancer belum melampirkan tautan bukti untuk milestone ini.
                  </p>
                )}
              </div>

              <div className="tbc-ms-block tbc-ms-note-box">
                <div className="tbc-ms-block-head">
                  <h3 className="inline-flex items-center gap-1.5">
                    <MessageSquare size={14} aria-hidden="true" />
                    Catatan dari Freelancer
                  </h3>
                  <span className="text-[11.5px] text-[#64748b]">Tenggat {milestone.dueDate}</span>
                </div>
                <p className="m-0 text-[13px] leading-relaxed text-[#334155]">
                  {milestone.evidenceNote || 'Belum ada catatan pengiriman dari freelancer.'}
                </p>
                {milestone.clientFeedback && (
                  <div className="tbc-notice-warn mt-2">
                    Catatan Anda sebelumnya: {milestone.clientFeedback}
                  </div>
                )}
              </div>
            </div>

            <div className="tbc-ms-col">
              <div className="tbc-ms-ai-box">
                <div className="tbc-ms-ai-head">
                  <Sparkles size={15} aria-hidden="true" />
                  <span>Ringkasan Pemeriksaan</span>
                </div>
                <ul className="tbc-ms-ai-list">
                  <li>
                    <CheckCircle2 size={15} className={hasEvidence ? 'text-[#059669]' : 'text-[#94a3b8]'} aria-hidden="true" />
                    <span>
                      {hasEvidence
                        ? 'Bukti hasil kerja sudah tersedia untuk ditinjau.'
                        : 'Menunggu freelancer mengirimkan bukti hasil kerja.'}
                    </span>
                  </li>
                  <li>
                    <Clock size={15} className="text-[#d97706]" aria-hidden="true" />
                    <span>
                      Periksa kesesuaian setiap kriteria secara manual sebelum menyetujui dana.
                    </span>
                  </li>
                </ul>
                <p className="tbc-ms-ai-foot">
                  <Info size={13} aria-hidden="true" />
                  <span>Keputusan tetap di tangan Anda.</span>
                </p>
              </div>

              <div className="tbc-ms-escrow-box">
                <div className="tbc-ms-escrow-top">
                  <span className="inline-flex items-center gap-1.5 font-bold text-[#0f172a]">
                    <Lock size={14} className="text-[#0b63e5]" aria-hidden="true" />
                    Dana Milestone
                  </span>
                  <span className="tbc-status tbc-status-info">
                    {isDone ? 'Dilepas (simulasi)' : 'Simulasi Escrow'}
                  </span>
                </div>
                <div className="tbc-ms-escrow-val">
                  <strong>{formatRupiah(milestone.amount)}</strong>
                  <ShieldCheck size={28} className="text-[#60a5fa]" aria-hidden="true" />
                </div>
                <p className="m-0 text-[12px] leading-relaxed text-[#475569]">
                  {isDone
                    ? 'Pelepasan dana simulasi telah dicatat setelah persetujuan Anda.'
                    : 'Tertahan dalam simulasi escrow hingga milestone ini Anda setujui.'}
                </p>
              </div>

              {milestone.status === 'Menunggu pendanaan' && (
                <button
                  type="button"
                  disabled={isBusy}
                  className="tbc-btn tbc-btn-primary tbc-btn-full"
                  onClick={() => void handleFund(milestone)}
                >
                  {isBusy ? 'Memproses...' : 'Danai Milestone (Simulasi)'}
                </button>
              )}

              {milestone.status === 'Menunggu tinjauan' && (
                <div className="tbc-ms-actions">
                  <button
                    type="button"
                    disabled={isBusy}
                    className="tbc-btn tbc-btn-primary tbc-btn-full"
                    onClick={() => void handleApprove(milestone)}
                  >
                    <CheckCircle2 size={16} aria-hidden="true" />
                    {isBusy ? 'Memproses...' : 'Setujui Hasil'}
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    className="tbc-btn tbc-btn-secondary tbc-btn-full"
                    onClick={() => {
                      setActiveAction({ milestoneId: milestone.id, kind: 'revisi' })
                      setReasonText('')
                      setErrorMsg('')
                    }}
                  >
                    <RotateCcw size={15} aria-hidden="true" />
                    Minta Revisi ({remainingRevisions} sisa)
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    className="tbc-btn tbc-btn-danger tbc-btn-full"
                    onClick={() => {
                      setActiveAction({ milestoneId: milestone.id, kind: 'sengketa' })
                      setReasonText('')
                      setErrorMsg('')
                    }}
                  >
                    <AlertTriangle size={15} aria-hidden="true" />
                    Ajukan Sengketa
                  </button>
                </div>
              )}

              {milestone.status === 'Sengketa terbuka' && (
                <div className="tbc-notice-err m-0">
                  Sengketa sedang terbuka. Menunggu peninjauan manusia.
                </div>
              )}

              {activeAction?.milestoneId === milestone.id && (
                <form className="grid gap-2.5 rounded-xl border border-[#dbe4f0] bg-[#f8fbff] p-3.5" onSubmit={(e) => void handleSubmitAction(e)}>
                  <label className="tbc-label">
                    {activeAction.kind === 'revisi'
                      ? 'Rincian revisi yang diminta'
                      : 'Alasan sengketa & bukti rujukan'}
                    <textarea
                      className="tbc-textarea"
                      value={reasonText}
                      onChange={(e) => setReasonText(e.target.value)}
                      placeholder={
                        activeAction.kind === 'revisi'
                          ? 'Contoh: Tingkatkan kontras warna tombol utama pada halaman Beranda.'
                          : 'Jelaskan bagian hasil yang belum sesuai kriteria kesepakatan.'
                      }
                    />
                  </label>
                  {errorMsg && (
                    <p role="alert" className="tbc-notice-err m-0">
                      {errorMsg}
                    </p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="submit"
                      disabled={isBusy}
                      className={
                        activeAction.kind === 'sengketa'
                          ? 'tbc-btn tbc-btn-danger tbc-btn-sm'
                          : 'tbc-btn tbc-btn-primary tbc-btn-sm'
                      }
                    >
                      {isBusy ? 'Menyimpan...' : activeAction.kind === 'revisi' ? 'Kirim Revisi' : 'Catat Sengketa'}
                    </button>
                    <button
                      type="button"
                      className="tbc-btn tbc-btn-secondary tbc-btn-sm"
                      onClick={() => {
                        setActiveAction(null)
                        setErrorMsg('')
                      }}
                    >
                      Batal
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </section>
      </div>

      <section className="tbc-surface" aria-label="Klausul dan riwayat persetujuan">
        <div className="tbc-ref-tabs" role="tablist" aria-label="Referensi kesepakatan">
          <button
            type="button"
            role="tab"
            aria-selected={refTab === 'klausul'}
            className={refTab === 'klausul' ? 'tbc-ref-tab is-active' : 'tbc-ref-tab'}
            onClick={() => setRefTab('klausul')}
          >
            Klausul Kesepakatan ({project.clauses.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={refTab === 'riwayat'}
            className={refTab === 'riwayat' ? 'tbc-ref-tab is-active' : 'tbc-ref-tab'}
            onClick={() => setRefTab('riwayat')}
          >
            Riwayat Persetujuan ({project.approvals.length})
          </button>
        </div>

        <div className="tbc-ref-body">
          {refTab === 'klausul' ? (
            <div>
              {project.clauses.map((clause) => (
                <div className="tbc-row-divider gap-1" key={clause.id}>
                  <strong className="text-[13px] text-[#0369a1]">
                    {clause.code}: {clause.title}
                  </strong>
                  <p className="m-0 text-[13px] leading-relaxed text-[#334155]">
                    {clause.detail}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <ol className="tbc-timeline">
              {project.approvals.map((ev) => (
                <li key={ev.id}>
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className="text-[#0f172a]">{ev.actor}</strong>
                    <span className="tbc-status tbc-status-muted">{ev.version}</span>
                    <span className="text-[11.5px] text-[#475569]">{ev.timestamp}</span>
                  </div>
                  <span className="text-[#334155]">{ev.action}</span>
                </li>
              ))}
            </ol>
          )}
        </div>
      </section>
    </div>
  )
}
