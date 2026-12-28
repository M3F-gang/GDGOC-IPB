import { useState } from 'react'
import { formatRupiah } from '../data'
import type { CustomerProjectState } from '../types'

type Props = {
  projects: CustomerProjectState[]
  activeProjectId: string
  isLoading?: boolean
  errorMessage?: string | null
  onRetry?: () => void
  onOpenProject: (projectId: string) => void
  onCreateNewClick: () => void
}

type Filter = 'semua' | 'aktif' | 'selesai'

function isProjectDone(project: CustomerProjectState): boolean {
  return (
    project.milestones.length > 0 &&
    project.milestones.every((m) => m.status === 'Disetujui')
  )
}

function getProjectStageText(project: CustomerProjectState): { label: string; cls: string } {
  if (isProjectDone(project)) return { label: 'Selesai', cls: 'tbc-status tbc-status-ok' }
  if (project.milestones.some((m) => m.status === 'Sengketa terbuka')) {
    return { label: 'Sengketa terbuka', cls: 'tbc-status tbc-status-danger' }
  }
  if (project.milestones.some((m) => m.status === 'Menunggu tinjauan')) {
    return { label: 'Menunggu tinjauan', cls: 'tbc-status tbc-status-warn' }
  }
  if (project.milestones.some((m) => m.status === 'Perlu revisi')) {
    return { label: 'Perlu revisi', cls: 'tbc-status tbc-status-warn' }
  }
  if (project.milestones.some((m) => m.status === 'Didanai (simulasi)')) {
    return { label: 'Sedang dikerjakan', cls: 'tbc-status tbc-status-info' }
  }
  if (project.milestones.length === 0) {
    return { label: 'Proyek chat', cls: 'tbc-status tbc-status-muted' }
  }
  return { label: 'Menunggu pendanaan', cls: 'tbc-status tbc-status-muted' }
}

export default function ProjectsListTab({
  projects,
  activeProjectId,
  isLoading = false,
  errorMessage = null,
  onRetry,
  onOpenProject,
  onCreateNewClick,
}: Props) {
  const [filter, setFilter] = useState<Filter>('semua')

  const filtered = projects.filter((p) => {
    if (filter === 'aktif') return !isProjectDone(p)
    if (filter === 'selesai') return isProjectDone(p)
    return true
  })

  return (
    <section className="tbc-ledger" aria-labelledby="projects-list-heading">
      <div className="tbc-surface-head">
        <div>
          <h2 id="projects-list-heading">Daftar proyek Anda ({projects.length})</h2>
          <p>Data diambil langsung dari server. Setiap proyek memiliki ruang chat dan milestone terpisah.</p>
        </div>

        <div className="tbc-list-toolbar">
          <div className="tbc-filter-group" role="group" aria-label="Filter status proyek">
            {(
              [
                ['semua', 'Semua'],
                ['aktif', 'Aktif'],
                ['selesai', 'Selesai'],
              ] as [Filter, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={filter === key ? 'tbc-btn tbc-btn-cobalt' : 'tbc-btn tbc-btn-quiet'}
                onClick={() => setFilter(key)}
              >
                {label}
              </button>
            ))}
          </div>
          <button type="button" className="tbc-btn tbc-btn-primary" onClick={onCreateNewClick}>
            Buat proyek baru
          </button>
        </div>
      </div>

      {isLoading ? (
        <div role="status" className="tbc-surface-pad text-[13px] text-[#475569]">
          Memuat daftar proyek dari server...
        </div>
      ) : errorMessage ? (
        <div role="alert" className="tbc-surface-pad grid gap-2.5 justify-items-start">
          <p className="m-0 text-[13px] font-semibold text-[#a11d12]">{errorMessage}</p>
          {onRetry && (
            <button type="button" className="tbc-btn tbc-btn-secondary" onClick={onRetry}>
              Coba lagi
            </button>
          )}
        </div>
      ) : filtered.length === 0 ? (
        <div className="tbc-surface-pad grid gap-3 justify-items-start text-[13px] text-[#475569]">
          <p className="m-0">
            {projects.length === 0
              ? 'Belum ada proyek pada akun ini. Buat proyek pertama Anda untuk mulai mengundang freelancer.'
              : 'Belum ada proyek pada filter ini.'}
          </p>
          {projects.length === 0 && (
            <button type="button" className="tbc-btn tbc-btn-primary" onClick={onCreateNewClick}>
              Buat proyek pertama
            </button>
          )}
        </div>
      ) : (
        <div>
          {filtered.map((proj) => {
            const doneCount = proj.milestones.filter((m) => m.status === 'Disetujui').length
            const totalCount = proj.milestones.length
            const stage = getProjectStageText(proj)
            const totalValue = proj.baseValue + proj.approvedAddonValue
            const isActive = proj.id === activeProjectId
            const pct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0

            return (
              <article
                key={proj.id}
                className={isActive ? 'tbc-project-row is-active' : 'tbc-project-row'}
              >
                <div className="tbc-project-row-info">
                  <div className="tbc-project-row-meta">
                    <span className="tbc-project-id">#{proj.id}</span>
                    <span className={stage.cls}>{stage.label}</span>
                    {isActive && <span className="tbc-status tbc-status-info">Sedang dibuka</span>}
                  </div>
                  <h3>{proj.title}</h3>
                  <p>
                    Freelancer: <strong>{proj.freelancerLabel}</strong> · Tenggat {proj.deadline}
                  </p>
                </div>

                <div className="tbc-project-row-progress">
                  <div className="tbc-mini-prog-top">
                    <span>Progres milestone</span>
                    <strong>{totalCount > 0 ? `${doneCount}/${totalCount} selesai` : 'Belum ada tahap'}</strong>
                  </div>
                  <div className="tbc-mini-bar" aria-hidden="true">
                    <div className="tbc-mini-bar-fill" style={{ width: `${pct}%` }} />
                  </div>
                </div>

                <div className="tbc-project-row-actions">
                  <div className="tbc-project-value">
                    <span>Nilai kesepakatan</span>
                    <strong>{formatRupiah(totalValue)}</strong>
                  </div>
                  <button
                    type="button"
                    className={isActive ? 'tbc-btn tbc-btn-secondary' : 'tbc-btn tbc-btn-cobalt'}
                    onClick={() => onOpenProject(proj.id)}
                  >
                    {isActive ? 'Lanjutkan' : 'Buka proyek'}
                  </button>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}
