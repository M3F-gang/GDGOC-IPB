import { useState, type FormEvent } from 'react'
import { formatRupiah } from '../data'
import type { CustomerProjectState, MilestoneStatus } from '../types'
import ProjectProgressStepper from './ProjectProgressStepper'
import MilestoneHistory from '../../components/workspace/MilestoneHistory'

type Props = {
  project: CustomerProjectState
  busyMilestoneId?: string | null
  onFundMilestone: (milestoneId: string) => Promise<void>
  onApproveMilestone: (milestoneId: string) => Promise<void>
  onRequestRevision: (milestoneId: string, note: string) => Promise<void>
  onRaiseDispute: (milestoneId: string, reason: string) => Promise<void>
}

function statusClass(status: MilestoneStatus): string {
  if (status === 'Disetujui') return 'tbc-status tbc-status-ok'
  if (status === 'Sengketa terbuka') return 'tbc-status tbc-status-danger'
  if (status === 'Menunggu tinjauan' || status === 'Perlu revisi') return 'tbc-status tbc-status-warn'
  return 'tbc-status tbc-status-info'
}

export default function ProjectApprovalTab({
  project,
  busyMilestoneId = null,
  onFundMilestone,
  onApproveMilestone,
  onRequestRevision,
  onRaiseDispute,
}: Props) {
  const [activeAction, setActiveAction] = useState<{
    milestoneId: string
    kind: 'revisi' | 'sengketa'
  } | null>(null)
  const [refTab, setRefTab] = useState<'klausul' | 'riwayat'>('klausul')
  const [reasonText, setReasonText] = useState('')
  const [errorMsg, setErrorMsg] = useState('')
  const [feedback, setFeedback] = useState('')

  const remainingRevisions = Math.max(0, project.revisionQuota - project.revisionsUsed)
  const approvedValue = project.milestones
    .filter((m) => m.status === 'Disetujui')
    .reduce((sum, m) => sum + m.amount, 0)
  const remainingValue = Math.max(0, project.baseValue + project.approvedAddonValue - approvedValue)

  async function handleFund(milestoneId: string, title: string, amount: number) {
    setErrorMsg('')
    setFeedback('')
    try {
      await onFundMilestone(milestoneId)
      setFeedback(`Pendanaan simulasi ${formatRupiah(amount)} dicatat untuk ${title}.`)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mencatat pendanaan simulasi.')
    }
  }

  async function handleApprove(milestoneId: string, title: string, amount: number) {
    setErrorMsg('')
    setFeedback('')
    try {
      await onApproveMilestone(milestoneId)
      setFeedback(`${title} disetujui. Pelepasan dana simulasi ${formatRupiah(amount)} dicatat.`)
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
        setFeedback('Permintaan revisi dikirim dan tersimpan pada riwayat proyek.')
      } else {
        await onRaiseDispute(activeAction.milestoneId, clean)
        setFeedback('Perbedaan pendapat dicatat beserta bukti. Menunggu peninjauan manusia.')
      }
      setActiveAction(null)
      setReasonText('')
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan tindakan.')
    }
  }

  return (
    <div className="grid min-w-0 grid-cols-1 gap-4">
      <ProjectProgressStepper project={project} />
      {feedback && <p role="status" className="tbc-notice-ok">{feedback}</p>}
      {errorMsg && !activeAction && <p role="alert" className="tbc-notice-err">{errorMsg}</p>}

      <div className="tbc-split tbc-milestone-split">
        <section className="tbc-ledger tbc-card-flex" aria-labelledby="milestone-heading">
          <div className="tbc-surface-head tbc-head-aligned">
            <div className="tbc-head-row">
              <h2 id="milestone-heading">Daftar milestone</h2>
              <span className="tbc-status tbc-status-muted">
                {project.milestones.length} tahap
              </span>
            </div>
            <p>Dana simulasi dilepas hanya setelah Anda menyetujui bukti hasil kerja.</p>
          </div>

          <div className="tbc-grow">
            {project.milestones.length === 0 ? (
              <div className="tbc-surface-pad text-[13px] text-[#475569]">
                Proyek ini belum memiliki rincian milestone. Buat proyek dari tab Buat Proyek untuk otomatis membuat tahap kesepakatan.
              </div>
            ) : (
              project.milestones.map((m) => {
                const isBusy = busyMilestoneId === m.id
                return (
                  <article className="tbc-row-divider" key={m.id}>
                    {Number.isFinite(Number(project.id)) && Number(project.id) > 0 && <MilestoneHistory projectId={Number(project.id)} milestoneId={Number(m.id)} />}
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h3 className="m-0 text-[14.5px] font-extrabold text-[#0f172a]">{m.title}</h3>
                        <p className="m-0 text-[12px] text-[#475569]">Tenggat: {m.dueDate}</p>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <span className={statusClass(m.status)}>{m.status}</span>
                        <strong className="text-[14.5px] font-extrabold text-[#0f172a]">
                          {formatRupiah(m.amount)}
                        </strong>
                      </div>
                    </div>

                    <dl className="m-0 grid gap-1 text-[13px] text-[#334155]">
                      <div>
                        <dt className="inline font-bold text-[#0f172a]">Hasil: </dt>
                        <dd className="m-0 inline">{m.deliverable || 'Sesuai ruang lingkup proyek.'}</dd>
                      </div>
                      <div>
                        <dt className="inline font-bold text-[#0f172a]">Kriteria: </dt>
                        <dd className="m-0 inline">{m.criteria || 'Disetujui kedua pihak.'}</dd>
                      </div>
                    </dl>

                    {(m.evidenceUrl || m.evidenceNote) && (
                      <div className="rounded bg-[#f6f8fa] px-3.5 py-2.5 text-[12.5px] text-[#334155] grid gap-1">
                        {m.evidenceUrl && (
                          <p className="m-0 break-all">
                            <strong className="text-[#0f172a]">Bukti:</strong>{' '}
                            <a
                              href={m.evidenceUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="text-[#0b5b98] underline"
                            >
                              {m.evidenceUrl}
                            </a>
                          </p>
                        )}
                        {m.evidenceNote && (
                          <p className="m-0"><strong className="text-[#0f172a]">Catatan:</strong> {m.evidenceNote}</p>
                        )}
                      </div>
                    )}

                    {m.clientFeedback && (
                      <div className="tbc-notice-warn">
                        Catatan Anda sebelumnya: {m.clientFeedback}
                      </div>
                    )}

                    {m.status === 'Menunggu pendanaan' && (
                      <div className="pt-1">
                        <button
                          type="button"
                          disabled={isBusy}
                          className="tbc-btn tbc-btn-primary"
                          onClick={() => void handleFund(m.id, m.title, m.amount)}
                        >
                          {isBusy ? 'Menyimpan...' : 'Danai (simulasi)'}
                        </button>
                      </div>
                    )}

                    {m.status === 'Menunggu tinjauan' && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        <button
                          type="button"
                          disabled={isBusy}
                          className="tbc-btn tbc-btn-primary"
                          onClick={() => void handleApprove(m.id, m.title, m.amount)}
                        >
                          {isBusy ? 'Memproses...' : 'Setujui & lepas dana (simulasi)'}
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          className="tbc-btn tbc-btn-secondary"
                          onClick={() => {
                            setActiveAction({ milestoneId: m.id, kind: 'revisi' })
                            setReasonText('')
                            setErrorMsg('')
                          }}
                        >
                          Minta revisi ({remainingRevisions} sisa)
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          className="tbc-btn tbc-btn-danger"
                          onClick={() => {
                            setActiveAction({ milestoneId: m.id, kind: 'sengketa' })
                            setReasonText('')
                            setErrorMsg('')
                          }}
                        >
                          Ajukan perbedaan pendapat
                        </button>
                      </div>
                    )}

                    {activeAction?.milestoneId === m.id && (
                      <form className="grid gap-2.5 border-t border-[#e2e8f0] pt-3" onSubmit={handleSubmitAction}>
                        <label className="tbc-label">
                          {activeAction.kind === 'revisi'
                            ? 'Rincian revisi tampilan yang diminta'
                            : 'Alasan perbedaan pendapat dan bukti rujukan'}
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
                        {errorMsg && <p role="alert" className="tbc-notice-err">{errorMsg}</p>}
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="submit"
                            disabled={isBusy}
                            className={activeAction.kind === 'sengketa' ? 'tbc-btn tbc-btn-danger' : 'tbc-btn tbc-btn-cobalt'}
                          >
                            {isBusy
                              ? 'Menyimpan...'
                              : activeAction.kind === 'revisi'
                                ? 'Kirim permintaan revisi'
                                : 'Catat perbedaan pendapat'}
                          </button>
                          <button
                            type="button"
                            className="tbc-btn tbc-btn-secondary"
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
                  </article>
                )
              })
            )}
          </div>

          <div className="tbc-milestone-summary-bar">
            <span>Sudah dilepas (simulasi): <strong>{formatRupiah(approvedValue)}</strong></span>
            <span>Sisa proyek: <strong>{formatRupiah(remainingValue)}</strong></span>
          </div>
        </section>

        <aside className="tbc-surface tbc-card-flex" aria-label="Klausul dan riwayat persetujuan">
          <div className="tbc-ref-tabs" role="tablist" aria-label="Referensi kesepakatan">
            <button
              type="button"
              role="tab"
              aria-selected={refTab === 'klausul'}
              className={refTab === 'klausul' ? 'tbc-ref-tab is-active' : 'tbc-ref-tab'}
              onClick={() => setRefTab('klausul')}
            >
              Klausul ({project.clauses.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={refTab === 'riwayat'}
              className={refTab === 'riwayat' ? 'tbc-ref-tab is-active' : 'tbc-ref-tab'}
              onClick={() => setRefTab('riwayat')}
            >
              Riwayat ({project.approvals.length})
            </button>
          </div>

          <div className="tbc-ref-body">
            {refTab === 'klausul' ? (
              project.clauses.length === 0 ? (
                <div className="tbc-surface-pad text-[13px] text-[#475569]">
                  Belum ada klausul tercatat pada proyek ini.
                </div>
              ) : (
                <div>
                  {project.clauses.map((clause) => (
                    <div className="tbc-row-divider gap-1" key={clause.id}>
                      <strong className="text-[13px] text-[#08497b]">
                        {clause.code}: {clause.title}
                      </strong>
                      <p className="m-0 text-[13px] leading-relaxed text-[#334155]">
                        {clause.detail}
                      </p>
                    </div>
                  ))}
                </div>
              )
            ) : project.approvals.length === 0 ? (
              <div className="tbc-surface-pad text-[13px] text-[#475569]">
                Belum ada riwayat aktivitas pada proyek ini.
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
        </aside>
      </div>
    </div>
  )
}
