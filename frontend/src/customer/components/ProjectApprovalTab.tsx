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
  Pencil,
  Play,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { formatRupiah } from '../data'
import MilestoneHistory from '../../components/workspace/MilestoneHistory'
import EscrowActions from '../../components/workspace/EscrowActions'
import { ReviewPanel } from '../../components/workspace/ReviewPanel'
import type { CustomerProjectState, Milestone, MilestoneStatus } from '../types'

type Props = {
  project: CustomerProjectState
  projects?: CustomerProjectState[]
  rawScope?: string
  rawDeadline?: string
  busyMilestoneId?: string | null
  crudBusy?: boolean
  onSelectProject?: (projectId: string) => void
  onFundMilestone: (milestoneId: string) => Promise<void>
  onApproveMilestone: (milestoneId: string) => Promise<void>
  onRequestRevision: (milestoneId: string, note: string) => Promise<void>
  onRaiseDispute: (milestoneId: string, reason: string) => Promise<void>
  onUpdateAgreement?: (body: {
    scope: string
    budget: number
    deadline: string
    revision_quota: number
  }) => Promise<void>
  onCreateMilestone?: (body: {
    title: string
    deliverable: string
    criteria: string
    amount: number
    due_date: string
  }) => Promise<void>
  onUpdateMilestone?: (
    milestoneId: string,
    body: {
      title: string
      deliverable: string
      criteria: string
      amount?: number
      due_date: string
    },
  ) => Promise<void>
  onDeleteMilestone?: (milestoneId: string) => Promise<void>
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
  rawScope,
  rawDeadline,
  busyMilestoneId = null,
  crudBusy = false,
  onSelectProject,
  onFundMilestone,
  onApproveMilestone,
  onRequestRevision,
  onRaiseDispute,
  onUpdateAgreement,
  onCreateMilestone,
  onUpdateMilestone,
  onDeleteMilestone,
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

  const [agreementModalOpen, setAgreementModalOpen] = useState(false)
  const [agScope, setAgScope] = useState('')
  const [agBudget, setAgBudget] = useState('')
  const [agDeadline, setAgDeadline] = useState('')
  const [agQuota, setAgQuota] = useState('')
  const [agError, setAgError] = useState('')

  const [msModal, setMsModal] = useState<{ mode: 'create' | 'edit'; target?: Milestone } | null>(null)
  const [msTitle, setMsTitle] = useState('')
  const [msDeliverable, setMsDeliverable] = useState('')
  const [msCriteria, setMsCriteria] = useState('')
  const [msAmount, setMsAmount] = useState('')
  const [msDueDate, setMsDueDate] = useState('')
  const [msError, setMsError] = useState('')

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

  function openAgreementModal() {
    setAgScope(rawScope || project.title)
    setAgBudget(String(project.baseValue))
    setAgDeadline(rawDeadline || project.deadline)
    setAgQuota(String(project.revisionQuota))
    setAgError('')
    setAgreementModalOpen(true)
  }

  function openCreateMilestoneModal() {
    setMsTitle('')
    setMsDeliverable('')
    setMsCriteria('')
    setMsAmount('')
    setMsDueDate(rawDeadline || project.deadline)
    setMsError('')
    setMsModal({ mode: 'create' })
  }

  function openEditMilestoneModal(target: Milestone) {
    setMsTitle(target.title)
    setMsDeliverable(target.deliverable)
    setMsCriteria(target.criteria)
    setMsAmount(String(target.amount))
    setMsDueDate(target.dueDate)
    setMsError('')
    setMsModal({ mode: 'edit', target })
  }

  async function handleAgreementSubmit(event: FormEvent) {
    event.preventDefault()
    if (!onUpdateAgreement) return
    const cleanScope = agScope.trim()
    const cleanDeadline = agDeadline.trim()
    const budgetVal = Number(agBudget.replace(/\D/g, '') || 0)
    const quotaVal = Number(agQuota.replace(/\D/g, '') || 0)
    if (!cleanScope) {
      setAgError('Ruang lingkup tidak boleh kosong.')
      return
    }
    if (!cleanDeadline) {
      setAgError('Tenggat tidak boleh kosong.')
      return
    }
    setAgError('')
    try {
      await onUpdateAgreement({
        scope: cleanScope,
        budget: budgetVal,
        deadline: cleanDeadline,
        revision_quota: quotaVal,
      })
      setAgreementModalOpen(false)
      setFeedback('Kesepakatan diperbarui dan versi kontrak dinaikkan.')
    } catch (err) {
      setAgError(err instanceof Error ? err.message : 'Gagal memperbarui kesepakatan.')
    }
  }

  async function handleMilestoneSubmit(event: FormEvent) {
    event.preventDefault()
    if (!msModal) return
    const cleanTitle = msTitle.trim()
    if (!cleanTitle) {
      setMsError('Judul milestone tidak boleh kosong.')
      return
    }
    const amountVal = Number(msAmount.replace(/\D/g, '') || 0)
    setMsError('')
    try {
      if (msModal.mode === 'create' && onCreateMilestone) {
        await onCreateMilestone({
          title: cleanTitle,
          deliverable: msDeliverable.trim(),
          criteria: msCriteria.trim(),
          amount: amountVal,
          due_date: msDueDate.trim() || 'Menyesuaikan',
        })
        setFeedback(`Milestone "${cleanTitle}" berhasil ditambahkan.`)
      } else if (msModal.mode === 'edit' && msModal.target && onUpdateMilestone) {
        const canEditAmount = msModal.target.status === 'Menunggu pendanaan'
        await onUpdateMilestone(msModal.target.id, {
          title: cleanTitle,
          deliverable: msDeliverable.trim(),
          criteria: msCriteria.trim(),
          ...(canEditAmount ? { amount: amountVal } : {}),
          due_date: msDueDate.trim() || 'Menyesuaikan',
        })
        setFeedback(`Milestone "${cleanTitle}" berhasil diperbarui.`)
      }
      setMsModal(null)
    } catch (err) {
      setMsError(err instanceof Error ? err.message : 'Gagal menyimpan milestone.')
    }
  }

  async function handleDelete(target: Milestone) {
    if (!onDeleteMilestone) return
    setErrorMsg('')
    setFeedback('')
    try {
      await onDeleteMilestone(target.id)
      setFeedback(`Milestone "${target.title}" dihapus.`)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menghapus milestone.')
    }
  }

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

  const modals = (
    <>
      {agreementModalOpen && (
        <div
          className="tbc-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-agreement-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setAgreementModalOpen(false)
          }}
        >
          <form className="tbc-modal" onSubmit={(e) => void handleAgreementSubmit(e)}>
            <div>
              <h2 id="edit-agreement-title" className="m-0 text-base font-extrabold text-[#0f172a]">
                Edit Kesepakatan ({project.agreementVersion})
              </h2>
              <p className="mt-1 m-0 text-[12.5px] text-[#475569]">
                Perubahan akan menaikkan versi kesepakatan dan dicatat pada riwayat proyek.
              </p>
            </div>

            <label className="tbc-label">
              Ruang lingkup
              <textarea
                className="tbc-textarea"
                value={agScope}
                onChange={(e) => setAgScope(e.target.value)}
                required
              />
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="tbc-label">
                Anggaran proyek (Rp)
                <input
                  className="tbc-input"
                  inputMode="numeric"
                  value={agBudget}
                  onChange={(e) => setAgBudget(e.target.value)}
                />
              </label>
              <label className="tbc-label">
                Jatah revisi
                <input
                  className="tbc-input"
                  type="number"
                  min={project.revisionsUsed}
                  max={20}
                  value={agQuota}
                  onChange={(e) => setAgQuota(e.target.value)}
                />
              </label>
            </div>
            <label className="tbc-label">
              Tenggat proyek
              <input
                className="tbc-input"
                value={agDeadline}
                onChange={(e) => setAgDeadline(e.target.value)}
                required
              />
            </label>

            {agError && <p role="alert" className="tbc-notice-err m-0">{agError}</p>}

            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                className="tbc-btn tbc-btn-secondary tbc-btn-sm"
                onClick={() => setAgreementModalOpen(false)}
              >
                Batal
              </button>
              <button type="submit" disabled={crudBusy} className="tbc-btn tbc-btn-primary tbc-btn-sm">
                {crudBusy ? 'Menyimpan...' : 'Simpan Perubahan'}
              </button>
            </div>
          </form>
        </div>
      )}

      {msModal && (
        <div
          className="tbc-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ms-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMsModal(null)
          }}
        >
          <form className="tbc-modal" onSubmit={(e) => void handleMilestoneSubmit(e)}>
            <div>
              <h2 id="ms-modal-title" className="m-0 text-base font-extrabold text-[#0f172a]">
                {msModal.mode === 'create' ? 'Tambah Milestone Baru' : 'Edit Milestone'}
              </h2>
            </div>

            <label className="tbc-label">
              Judul milestone
              <input
                className="tbc-input"
                value={msTitle}
                onChange={(e) => setMsTitle(e.target.value)}
                placeholder="Contoh: Desain UI & Wireframe"
                required
              />
            </label>
            <label className="tbc-label">
              Hasil kerja (deliverable)
              <input
                className="tbc-input"
                value={msDeliverable}
                onChange={(e) => setMsDeliverable(e.target.value)}
                placeholder="Contoh: Link Figma halaman utama & mobile"
              />
            </label>
            <label className="tbc-label">
              Kriteria penerimaan (pisahkan dengan koma)
              <textarea
                className="tbc-textarea"
                value={msCriteria}
                onChange={(e) => setMsCriteria(e.target.value)}
                placeholder="Contoh: Responsif desktop & mobile, navigasi jelas"
              />
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="tbc-label">
                Nominal milestone (Rp)
                <input
                  className="tbc-input"
                  inputMode="numeric"
                  disabled={msModal.mode === 'edit' && msModal.target?.status !== 'Menunggu pendanaan'}
                  value={msAmount}
                  onChange={(e) => setMsAmount(e.target.value)}
                  placeholder="Contoh: 1000000"
                />
              </label>
              <label className="tbc-label">
                Tenggat milestone
                <input
                  className="tbc-input"
                  value={msDueDate}
                  onChange={(e) => setMsDueDate(e.target.value)}
                  placeholder="Contoh: 10 Hari"
                />
              </label>
            </div>

            {msError && <p role="alert" className="tbc-notice-err m-0">{msError}</p>}

            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                className="tbc-btn tbc-btn-secondary tbc-btn-sm"
                onClick={() => setMsModal(null)}
              >
                Batal
              </button>
              <button type="submit" disabled={crudBusy} className="tbc-btn tbc-btn-primary tbc-btn-sm">
                {crudBusy ? 'Menyimpan...' : msModal.mode === 'create' ? 'Tambahkan' : 'Simpan'}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  )

  if (!milestone) {
    return (
      <div className="tbc-ms-wrap">
        {feedback && <p role="status" className="tbc-notice-ok m-0">{feedback}</p>}
        {errorMsg && <p role="alert" className="tbc-notice-err m-0">{errorMsg}</p>}
        <section className="tbc-surface tbc-surface-pad grid gap-3 justify-items-start">
          <p className="m-0 text-[13px] text-[#475569]">
            Belum ada milestone pada proyek ini.
          </p>
          <div className="flex flex-wrap gap-2">
            {onCreateMilestone && (
              <button
                type="button"
                className="tbc-btn tbc-btn-primary tbc-btn-sm"
                onClick={openCreateMilestoneModal}
              >
                <Plus size={15} aria-hidden="true" />
                Tambah Milestone
              </button>
            )}
            {onUpdateAgreement && (
              <button
                type="button"
                className="tbc-btn tbc-btn-secondary tbc-btn-sm"
                onClick={openAgreementModal}
              >
                <Pencil size={14} aria-hidden="true" />
                Edit Kesepakatan
              </button>
            )}
          </div>
        </section>
        {modals}
      </div>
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
            {onCreateMilestone ? (
              <button
                type="button"
                className="tbc-btn tbc-btn-secondary tbc-btn-sm"
                onClick={openCreateMilestoneModal}
              >
                <Plus size={14} aria-hidden="true" />
                Tambah
              </button>
            ) : (
              <span>
                {approvedCount}/{totalCount} disetujui ({progressPct}%)
              </span>
            )}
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
              {onUpdateMilestone && (
                <button
                  type="button"
                  className="tbc-btn tbc-btn-secondary tbc-btn-sm"
                  onClick={() => openEditMilestoneModal(milestone)}
                >
                  <Pencil size={13} aria-hidden="true" />
                  Edit
                </button>
              )}
              {onDeleteMilestone && milestone.status === 'Menunggu pendanaan' && (
                <button
                  type="button"
                  className="tbc-btn tbc-btn-danger tbc-btn-sm"
                  disabled={crudBusy}
                  onClick={() => void handleDelete(milestone)}
                >
                  <Trash2 size={13} aria-hidden="true" />
                  Hapus
                </button>
              )}
              <span>
                {selectedIndex + 1}/{totalCount}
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

              {Number.isFinite(Number(project.id)) && Number(project.id) > 0 && (
                <MilestoneHistory
                  projectId={Number(project.id)}
                  milestoneId={Number(milestone.id)}
                />
              )}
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

              <div hidden={!!milestone.txHash} className="tbc-ms-escrow-box">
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

              {Number.isFinite(Number(project.id)) &&
                Number(project.id) > 0 &&
                Number.isFinite(Number(milestone.id)) &&
                Number(milestone.id) > 0 && (
                  <>
                    <ReviewPanel path={'/api/projects/'+project.id+'/milestones/'+milestone.id}/>
                    <EscrowActions path={'/api/projects/'+project.id+'/milestones/'+milestone.id} status={milestone.status}
                      legacy={{projectId:Number(project.id),milestoneId:Number(milestone.id),milestoneAmountIdr:milestone.amount,milestoneStatus:milestone.status,existingTxHash:milestone.txHash,existingChainId:milestone.chainId,onVerified:setFeedback}}/>
                  </>
                )}

              {milestone.status === 'Menunggu pendanaan' && (
                <button
                  type="button"
                  disabled={isBusy}
                  className="tbc-btn tbc-btn-secondary tbc-btn-full"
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
                    hidden={!!milestone.txHash} className={milestone.txHash ? 'tbc-btn tbc-btn-secondary tbc-btn-full' : 'tbc-btn tbc-btn-primary tbc-btn-full'}
                    onClick={() => void handleApprove(milestone)}
                  >
                    <CheckCircle2 size={16} aria-hidden="true" />
                    {isBusy
                      ? 'Memproses...'
                      : milestone.txHash
                        ? 'Setujui Hasil (Simulasi Server)'
                        : 'Setujui Hasil'}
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
                    hidden={!!milestone.txHash} className="tbc-btn tbc-btn-danger tbc-btn-full"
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
              {onUpdateAgreement && (
                <div className="flex justify-end px-5 pt-3">
                  <button
                    type="button"
                    className="tbc-btn tbc-btn-secondary tbc-btn-sm"
                    onClick={openAgreementModal}
                  >
                    <Pencil size={13} aria-hidden="true" />
                    Edit Kesepakatan ({project.agreementVersion})
                  </button>
                </div>
              )}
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

      {modals}
    </div>
  )
}
