import { useState } from 'react'
import {
  Briefcase,
  CheckCircle2,
  Clock,
  Code2,
  FileText,
  FolderKanban,
  Headphones,
  Heart,
  Info,
  Layers,
  MessageSquareText,
  RotateCcw,
  Scale,
  Settings2,
  Sparkles,
} from 'lucide-react'
import { formatRupiah } from '../data'
import type { CandidateProfile, CustomerProjectState } from '../types'

type Props = {
  project: CustomerProjectState
  projects?: CustomerProjectState[]
  onSelectProject?: (projectId: string) => void
  onToggleInvite: (candidateId: string) => void
  onOpenChat: () => void
  onManageProject: () => void
}

type DetailTab = 'detail' | 'perbandingan' | 'analisis'
type SortMode = 'rekomendasi' | 'murah' | 'mahal'

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'F'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[1][0]).toUpperCase()
}

function getProposalAmount(candidate: CandidateProfile, project: CustomerProjectState): number {
  return Math.max(candidate.budgetMin, Math.min(candidate.budgetMax, project.baseValue))
}

export default function OffersInboxTab({
  project,
  projects,
  onSelectProject,
  onToggleInvite,
  onOpenChat,
  onManageProject,
}: Props) {
  const [detailTab, setDetailTab] = useState<DetailTab>('detail')
  const [sortBy, setSortBy] = useState<SortMode>('rekomendasi')
  const [selectedId, setSelectedId] = useState<string>(
    () => project.candidates[0]?.id ?? '',
  )
  const [feedback, setFeedback] = useState('')

  const proposals = project.candidates
    .map((candidate) => ({
      candidate,
      price: getProposalAmount(candidate, project),
    }))
    .sort((a, b) => {
      if (sortBy === 'murah') return a.price - b.price
      if (sortBy === 'mahal') return b.price - a.price
      return 0
    })

  const activeProposal =
    proposals.find((p) => p.candidate.id === selectedId) ?? proposals[0] ?? null
  const activeCandidate = activeProposal?.candidate ?? null
  const activePrice = activeProposal?.price ?? project.baseValue

  const lowestProposal = proposals.reduce(
    (best, cur) => (!best || cur.price < best.price ? cur : best),
    null as (typeof proposals)[number] | null,
  )

  return (
    <div className="tbc-of-wrap">
      <section className="tbc-of-topbar" aria-label="Ringkasan proyek penawaran">
        <div className="tbc-of-proj">
          <span className="tbc-ms-project-icon" aria-hidden="true">
            <FolderKanban size={20} strokeWidth={2} />
          </span>
          <div className="tbc-ms-project-meta">
            {projects && projects.length > 1 && onSelectProject ? (
              <select
                aria-label="Pilih proyek penawaran"
                className="tbc-ms-project-select"
                value={project.id}
                onChange={(e) => onSelectProject(e.target.value)}
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title} · {p.id}
                  </option>
                ))}
              </select>
            ) : (
              <strong>{project.title}</strong>
            )}
            <span>
              {project.id} · Tenggat {project.deadline}
            </span>
          </div>
          <span className="tbc-status tbc-status-warn">Menunggu Pemilihan</span>
        </div>

        <div className="tbc-of-topbar-right">
          <div className="tbc-of-deadline">
            <Clock size={18} className="text-[#0b63e5]" aria-hidden="true" />
            <div>
              <span>Jumlah penawaran</span>
              <strong>{proposals.length} kandidat (simulasi)</strong>
            </div>
          </div>
          <button
            type="button"
            className="tbc-btn tbc-btn-secondary tbc-btn-sm"
            onClick={onManageProject}
          >
            <Settings2 size={15} aria-hidden="true" />
            Kelola Proyek
          </button>
        </div>
      </section>

      {feedback && (
        <p role="status" className="tbc-notice-ok m-0">
          {feedback}
        </p>
      )}

      <div className="tbc-of-main">
        <aside className="tbc-surface tbc-of-list-col" aria-label="Daftar penawaran masuk">
          <div className="tbc-of-list-head">
            <div>
              <h2>Daftar Penawaran ({proposals.length})</h2>
              <p>{proposals.length} freelancer tersedia untuk proyek ini.</p>
            </div>
            <select
              aria-label="Urutkan penawaran"
              className="tbc-sort-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortMode)}
            >
              <option value="rekomendasi">Urutkan: Rekomendasi</option>
              <option value="murah">Harga terendah</option>
              <option value="mahal">Harga tertinggi</option>
            </select>
          </div>

          <div className="tbc-of-items">
            {proposals.map(({ candidate, price }, idx) => {
              const isActive = activeCandidate?.id === candidate.id
              return (
                <article
                  key={candidate.id}
                  className={isActive ? 'tbc-of-item is-active' : 'tbc-of-item'}
                  onClick={() => {
                    setSelectedId(candidate.id)
                    setFeedback('')
                  }}
                >
                  <span className="tbc-fl-avatar" aria-hidden="true">
                    {getInitials(candidate.displayName)}
                  </span>

                  <div className="tbc-of-item-copy">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <strong>{candidate.displayName}</strong>
                      {idx === 0 && sortBy === 'rekomendasi' && (
                        <span className="tbc-of-ai-pill">
                          <Sparkles size={11} aria-hidden="true" />
                          Pilihan Utama
                        </span>
                      )}
                    </div>
                    <p>{candidate.roleTitle}</p>
                    <p className="text-[11px] text-[#64748b]">{candidate.experience}</p>
                  </div>

                  <div className="tbc-of-price-col">
                    <strong className="tbc-of-item-price">{formatRupiah(price)}</strong>
                    <span
                      className={
                        candidate.availability === 'Tersedia'
                          ? 'tbc-status tbc-status-ok'
                          : 'tbc-status tbc-status-warn'
                      }
                    >
                      {candidate.availability}
                    </span>
                  </div>
                </article>
              )
            })}
          </div>
        </aside>

        {activeCandidate && (
          <section className="tbc-surface tbc-of-detail-col" aria-label="Detail penawaran">
            <div className="tbc-of-tabs" role="tablist" aria-label="Tampilan penawaran">
              <button
                type="button"
                role="tab"
                aria-selected={detailTab === 'detail'}
                className={detailTab === 'detail' ? 'tbc-of-tab is-active' : 'tbc-of-tab'}
                onClick={() => setDetailTab('detail')}
              >
                <FileText size={15} aria-hidden="true" />
                Detail Penawaran
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={detailTab === 'perbandingan'}
                className={detailTab === 'perbandingan' ? 'tbc-of-tab is-active' : 'tbc-of-tab'}
                onClick={() => setDetailTab('perbandingan')}
              >
                <Scale size={15} aria-hidden="true" />
                Perbandingan
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={detailTab === 'analisis'}
                className={detailTab === 'analisis' ? 'tbc-of-tab is-active' : 'tbc-of-tab'}
                onClick={() => setDetailTab('analisis')}
              >
                <Sparkles size={15} aria-hidden="true" />
                Analisis AI
              </button>
            </div>

            <div className="tbc-of-peer">
              <span className="tbc-fl-avatar is-lg" aria-hidden="true">
                {getInitials(activeCandidate.displayName)}
              </span>
              <div className="min-w-0 flex-1">
                <h3>{activeCandidate.displayName}</h3>
                <p>{activeCandidate.roleTitle}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className="tbc-btn tbc-btn-secondary tbc-btn-sm"
                  onClick={onOpenChat}
                >
                  <MessageSquareText size={15} aria-hidden="true" />
                  Kirim Pesan
                </button>
                <button
                  type="button"
                  className={
                    activeCandidate.invited
                      ? 'tbc-btn tbc-btn-secondary tbc-btn-sm text-[#e11d48]'
                      : 'tbc-btn tbc-btn-secondary tbc-btn-sm'
                  }
                  onClick={() => onToggleInvite(activeCandidate.id)}
                >
                  <Heart
                    size={15}
                    fill={activeCandidate.invited ? 'currentColor' : 'none'}
                    aria-hidden="true"
                  />
                  {activeCandidate.invited ? 'Tersimpan' : 'Simpan'}
                </button>
              </div>
            </div>

            <div className="tbc-of-metrics">
              <div>
                <Briefcase size={16} className="text-[#0b63e5]" aria-hidden="true" />
                <span>Pengalaman</span>
                <strong>{activeCandidate.experience}</strong>
              </div>
              <div>
                <Clock size={16} className="text-[#059669]" aria-hidden="true" />
                <span>Ketersediaan</span>
                <strong>{activeCandidate.availability}</strong>
              </div>
              <div>
                <RotateCcw size={16} className="text-[#d97706]" aria-hidden="true" />
                <span>Kuota Revisi</span>
                <strong>{project.revisionQuota} kali revisi</strong>
              </div>
            </div>

            {detailTab === 'detail' && (
              <div className="tbc-of-detail-body">
                <div className="tbc-of-detail-left">
                  <h4>Rincian Penawaran</h4>
                  <dl className="tbc-of-dl">
                    <div>
                      <dt>
                        <Layers size={15} aria-hidden="true" />
                        Lingkup
                      </dt>
                      <dd>{project.title}</dd>
                    </div>
                    <div>
                      <dt>
                        <Code2 size={15} aria-hidden="true" />
                        Teknologi
                      </dt>
                      <dd className="flex flex-wrap gap-1.5">
                        {activeCandidate.skills.map((skill) => (
                          <span key={skill} className="tbc-fl-skill-chip">
                            {skill}
                          </span>
                        ))}
                      </dd>
                    </div>
                    <div>
                      <dt>
                        <RotateCcw size={15} aria-hidden="true" />
                        Revisi
                      </dt>
                      <dd>{project.revisionQuota} kali revisi (sesuai kesepakatan)</dd>
                    </div>
                    <div>
                      <dt>
                        <Headphones size={15} aria-hidden="true" />
                        Catatan
                      </dt>
                      <dd>{activeCandidate.portfolioNote}</dd>
                    </div>
                  </dl>
                </div>

                <div className="tbc-of-summary">
                  <span className="text-[12px] font-bold text-[#475569]">Total Penawaran</span>
                  <strong className="tbc-of-grand">{formatRupiah(activePrice)}</strong>
                  <div className="tbc-of-sum-row">
                    <span>Pekerjaan Utama</span>
                    <strong>{formatRupiah(activePrice)}</strong>
                  </div>
                  <div className="tbc-of-sum-row">
                    <span>Biaya Layanan (0%)</span>
                    <strong>Rp0</strong>
                  </div>
                  <div className="tbc-of-sum-final">
                    <span>Total Akhir</span>
                    <strong>{formatRupiah(activePrice)}</strong>
                  </div>
                </div>
              </div>
            )}

            {detailTab === 'perbandingan' && (
              <div className="overflow-x-auto">
                <table className="tbc-table">
                  <thead>
                    <tr>
                      <th>Freelancer</th>
                      <th>Ketersediaan</th>
                      <th>Keahlian utama</th>
                      <th>Estimasi biaya</th>
                    </tr>
                  </thead>
                  <tbody>
                    {proposals.map(({ candidate, price }) => (
                      <tr key={candidate.id}>
                        <td>
                          <strong>{candidate.displayName}</strong>
                        </td>
                        <td>
                          <span
                            className={
                              candidate.availability === 'Tersedia'
                                ? 'tbc-status tbc-status-ok'
                                : 'tbc-status tbc-status-warn'
                            }
                          >
                            {candidate.availability}
                          </span>
                        </td>
                        <td>{candidate.skills.slice(0, 3).join(', ')}</td>
                        <td>
                          <strong>{formatRupiah(price)}</strong>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {detailTab === 'analisis' && (
              <div className="tbc-ms-ai-box">
                <div className="tbc-ms-ai-head">
                  <Sparkles size={15} aria-hidden="true" />
                  <span>Ringkasan Perbandingan</span>
                </div>
                <ul className="tbc-ms-ai-list">
                  {lowestProposal && (
                    <li>
                      <CheckCircle2 size={15} className="text-[#059669]" aria-hidden="true" />
                      <span>
                        Estimasi biaya terendah saat ini adalah{' '}
                        <strong>{lowestProposal.candidate.displayName}</strong> (
                        <strong>{formatRupiah(lowestProposal.price)}</strong>).
                      </span>
                    </li>
                  )}
                  <li>
                    <Info size={15} className="text-[#0b63e5]" aria-hidden="true" />
                    <span>
                      <strong>{activeCandidate.displayName}</strong> berstatus{' '}
                      <strong>{activeCandidate.availability}</strong> dengan keahlian{' '}
                      {activeCandidate.skills.slice(0, 3).join(', ')}.
                    </span>
                  </li>
                </ul>
                <p className="tbc-ms-ai-foot">
                  <Info size={13} aria-hidden="true" />
                  <span>Rekomendasi lokal (belum terhubung AI backend). Keputusan tetap di tangan Anda.</span>
                </p>
              </div>
            )}

            <div className="tbc-of-actions tbc-of-actions-2col">
              <button
                type="button"
                className="tbc-btn tbc-btn-primary tbc-btn-full"
                onClick={() => {
                  if (!activeCandidate.invited) onToggleInvite(activeCandidate.id)
                  setFeedback(
                    `${activeCandidate.displayName} dipilih dan disimpan ke daftar favorit/undangan proyek.`,
                  )
                }}
              >
                <CheckCircle2 size={16} aria-hidden="true" />
                {activeCandidate.invited ? 'Sudah Dipilih' : 'Pilih Penawaran Ini'}
              </button>
              <button
                type="button"
                className="tbc-btn tbc-btn-secondary tbc-btn-full"
                onClick={() => setDetailTab('perbandingan')}
              >
                <Scale size={15} aria-hidden="true" />
                Bandingkan dengan Lainnya
              </button>
            </div>
          </section>
        )}
      </div>
    </div>
  )
}
