import { useState } from 'react'
import {
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  ChevronRight,
  Code2,
  Coins,
  FileText,
  Folder,
  Layers,
  LayoutTemplate,
  MessageSquareText,
  PlusCircle,
  Search,
} from 'lucide-react'
import { formatRupiah } from '../data'
import type { CustomerProjectState } from '../types'

type Props = {
  projects: CustomerProjectState[]
  activeProjectId: string
  searchQuery?: string
  isLoading?: boolean
  errorMessage?: string | null
  onRetry?: () => void
  onOpenProject: (projectId: string) => void
  onChatProject?: (projectId: string) => void
  onCreateNewClick: () => void
  onFindCandidatesClick?: () => void
  onViewOffersClick?: () => void
}

type Filter = 'semua' | 'aktif' | 'selesai'
type SortMode = 'terbaru' | 'nilai'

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
    return { label: 'Dalam Proses', cls: 'tbc-status tbc-status-info' }
  }
  if (project.milestones.length === 0) {
    return { label: 'Proyek chat', cls: 'tbc-status tbc-status-muted' }
  }
  return { label: 'Menunggu pendanaan', cls: 'tbc-status tbc-status-muted' }
}

export default function ProjectsListTab({
  projects,
  activeProjectId,
  searchQuery = '',
  isLoading = false,
  errorMessage = null,
  onRetry,
  onOpenProject,
  onChatProject,
  onCreateNewClick,
  onFindCandidatesClick,
  onViewOffersClick,
}: Props) {
  const [filter, setFilter] = useState<Filter>('semua')
  const [sortBy, setSortBy] = useState<SortMode>('terbaru')

  const activeCount = projects.filter((p) => !isProjectDone(p)).length
  const doneCountTotal = projects.filter(isProjectDone).length
  const totalValueAll = projects.reduce(
    (sum, p) => sum + p.baseValue + p.approvedAddonValue,
    0,
  )

  const q = searchQuery.trim().toLowerCase()
  const filtered = projects
    .filter((p) => {
      if (filter === 'aktif' && isProjectDone(p)) return false
      if (filter === 'selesai' && !isProjectDone(p)) return false
      if (!q) return true
      return (
        p.title.toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q) ||
        p.freelancerLabel.toLowerCase().includes(q)
      )
    })
    .sort((a, b) => {
      if (sortBy === 'nilai') {
        return b.baseValue + b.approvedAddonValue - (a.baseValue + a.approvedAddonValue)
      }
      return 0
    })

  return (
    <div className="tbc-dash">
      <section className="tbc-hero" aria-label="Selamat datang di TrustBridge">
        <div className="tbc-hero-copy">
          <h2>
            Wujudkan Proyek Anda Bersama <span>Freelancer Terpercaya</span>
          </h2>
          <p>
            Dari ide, perencanaan, hingga penyelesaian. Semua lebih mudah, aman, dan terukur di
            trustbridge.
          </p>
        </div>

        <div className="tbc-hero-art" aria-hidden="true">
          <div className="tbc-art-chip tbc-art-code">
            <Code2 size={18} strokeWidth={2.2} />
          </div>
          <div className="tbc-art-window">
            <div className="tbc-art-dots">
              <span />
              <span />
              <span />
            </div>
            <div className="tbc-art-rows">
              <div className="tbc-art-row">
                <i className="is-check"><Check size={10} strokeWidth={3} /></i>
                <b />
              </div>
              <div className="tbc-art-row">
                <i className="is-check"><Check size={10} strokeWidth={3} /></i>
                <b className="is-mid" />
              </div>
              <div className="tbc-art-row">
                <i className="is-check"><Check size={10} strokeWidth={3} /></i>
                <b className="is-short" />
              </div>
            </div>
          </div>
          <div className="tbc-art-chip tbc-art-card">
            <span className="tbc-art-avatar" />
            <span className="tbc-art-lines">
              <b />
              <b className="is-short" />
            </span>
          </div>
        </div>
      </section>

      <section className="tbc-kpi-grid" aria-label="Ringkasan proyek">
        <article className="tbc-kpi-card is-blue">
          <span className="tbc-kpi-icon" aria-hidden="true">
            <Folder size={20} strokeWidth={2} />
          </span>
          <div className="tbc-kpi-body">
            <span>Total Proyek</span>
            <strong>{projects.length}</strong>
          </div>
        </article>

        <article className="tbc-kpi-card is-violet">
          <span className="tbc-kpi-icon" aria-hidden="true">
            <Layers size={20} strokeWidth={2} />
          </span>
          <div className="tbc-kpi-body">
            <span>Dalam Proses</span>
            <strong>{activeCount}</strong>
          </div>
        </article>

        <article className="tbc-kpi-card is-green">
          <span className="tbc-kpi-icon" aria-hidden="true">
            <CheckCircle2 size={20} strokeWidth={2} />
          </span>
          <div className="tbc-kpi-body">
            <span>Selesai</span>
            <strong>{doneCountTotal}</strong>
          </div>
        </article>

        <article className="tbc-kpi-card is-amber">
          <span className="tbc-kpi-icon" aria-hidden="true">
            <Coins size={20} strokeWidth={2} />
          </span>
          <div className="tbc-kpi-body">
            <span>Total Nilai Proyek</span>
            <strong className="is-money">{formatRupiah(totalValueAll)}</strong>
          </div>
        </article>
      </section>

      <section className="tbc-action-grid" aria-label="Aksi cepat">
        <button type="button" className="tbc-action-card is-primary" onClick={onCreateNewClick}>
          <span className="tbc-action-icon" aria-hidden="true">
            <PlusCircle size={22} strokeWidth={2} />
          </span>
          <span className="tbc-action-copy">
            <strong>Buat Proyek Baru</strong>
            <span>Tentukan kebutuhan dan mulai cari freelancer</span>
          </span>
          <ArrowRight size={18} className="tbc-action-arrow" aria-hidden="true" />
        </button>

        <button
          type="button"
          className="tbc-action-card"
          onClick={onFindCandidatesClick ?? onCreateNewClick}
        >
          <span className="tbc-action-icon is-sky" aria-hidden="true">
            <Search size={20} strokeWidth={2.2} />
          </span>
          <span className="tbc-action-copy">
            <strong>Cari Freelancer</strong>
            <span>Temukan talenta sesuai kebutuhan Anda</span>
          </span>
          <ChevronRight size={18} className="tbc-action-arrow" aria-hidden="true" />
        </button>

        <button
          type="button"
          className="tbc-action-card"
          onClick={onViewOffersClick ?? onCreateNewClick}
        >
          <span className="tbc-action-icon is-sky" aria-hidden="true">
            <FileText size={20} strokeWidth={2.1} />
          </span>
          <span className="tbc-action-copy">
            <strong>Lihat Penawaran</strong>
            <span>Cek dan bandingkan penawaran masuk</span>
          </span>
          <ChevronRight size={18} className="tbc-action-arrow" aria-hidden="true" />
        </button>
      </section>

      <section className="tbc-surface tbc-projects-card" aria-labelledby="projects-list-heading">
        <div className="tbc-projects-head">
          <div>
            <h2 id="projects-list-heading">Proyek Saya ({projects.length})</h2>
            <p>Daftar seluruh proyek yang Anda buat dan kelola.</p>
          </div>

          <div className="tbc-list-toolbar">
            <div className="tbc-filter-group" role="group" aria-label="Filter status proyek">
              {(
                [
                  ['semua', `Semua (${projects.length})`],
                  ['aktif', `Dalam Proses (${activeCount})`],
                  ['selesai', `Selesai (${doneCountTotal})`],
                ] as [Filter, string][]
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  className={filter === key ? 'tbc-pill-btn is-active' : 'tbc-pill-btn'}
                  onClick={() => setFilter(key)}
                >
                  {label}
                </button>
              ))}
            </div>

            <select
              aria-label="Urutkan proyek"
              className="tbc-sort-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortMode)}
            >
              <option value="terbaru">Terbaru</option>
              <option value="nilai">Nilai tertinggi</option>
            </select>
          </div>
        </div>

        {isLoading ? (
          <div className="tbc-surface-pad text-[13px] text-[#475569]">
            Memuat daftar proyek dari server...
          </div>
        ) : errorMessage ? (
          <div className="tbc-surface-pad grid gap-3 justify-items-start">
            <p role="alert" className="tbc-notice-err m-0">{errorMessage}</p>
            {onRetry && (
              <button type="button" className="tbc-btn tbc-btn-secondary tbc-btn-sm" onClick={onRetry}>
                Coba lagi
              </button>
            )}
          </div>
        ) : filtered.length === 0 ? (
          <div className="tbc-surface-pad text-[13px] text-[#475569]">
            Belum ada proyek yang cocok dengan filter atau pencarian ini.
          </div>
        ) : (
          <div className="tbc-projects-list">
            {filtered.map((proj) => {
              const done = isProjectDone(proj)
              const doneCount = proj.milestones.filter((m) => m.status === 'Disetujui').length
              const totalCount = proj.milestones.length
              const stage = getProjectStageText(proj)
              const totalValue = proj.baseValue + proj.approvedAddonValue
              const isActive = proj.id === activeProjectId
              const pct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0

              return (
                <article
                  key={proj.id}
                  className={isActive ? 'tbc-proj-card is-active' : 'tbc-proj-card'}
                >
                  <span
                    className={done ? 'tbc-proj-glyph is-violet' : 'tbc-proj-glyph'}
                    aria-hidden="true"
                  >
                    <LayoutTemplate size={22} strokeWidth={1.9} />
                  </span>

                  <div className="tbc-proj-info">
                    <h3>{proj.title}</h3>
                    <p className="tbc-proj-meta">
                      <span className="tbc-project-id">#{proj.id}</span>
                      <span>·</span>
                      <span>
                        Freelancer: <strong>{proj.freelancerLabel}</strong>
                      </span>
                    </p>
                    <p className="tbc-proj-date">
                      <Calendar size={12} strokeWidth={2} aria-hidden="true" />
                      <span>
                        {done ? 'Selesai' : 'Tenggat'}: {proj.deadline}
                      </span>
                    </p>
                  </div>

                  <div className="tbc-proj-progress">
                    <div className="tbc-mini-prog-top">
                      <span>Progres</span>
                      <strong>
                        {doneCount}/{totalCount} milestone
                      </strong>
                    </div>
                    <div className="tbc-mini-bar-row">
                      <div className="tbc-mini-bar" aria-hidden="true">
                        <div className="tbc-mini-bar-fill" style={{ width: `${pct}%` }} />
                      </div>
                      {done && (
                        <span className="tbc-prog-check" aria-hidden="true">
                          <Check size={11} strokeWidth={3} />
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="tbc-proj-stage">
                    <span className={stage.cls}>{stage.label}</span>
                  </div>

                  <div className="tbc-proj-value">
                    <span>Nilai Proyek</span>
                    <strong>{formatRupiah(totalValue)}</strong>
                  </div>

                  <div className="tbc-proj-actions">
                    <button
                      type="button"
                      className="tbc-btn tbc-btn-secondary tbc-btn-sm"
                      onClick={() => onOpenProject(proj.id)}
                    >
                      Detail
                    </button>
                    <button
                      type="button"
                      className="tbc-btn tbc-btn-primary tbc-btn-sm"
                      onClick={() => (onChatProject ? onChatProject(proj.id) : onOpenProject(proj.id))}
                    >
                      <MessageSquareText size={14} strokeWidth={2.2} aria-hidden="true" />
                      Chat
                    </button>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
