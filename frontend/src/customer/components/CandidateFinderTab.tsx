import { useState, type FormEvent } from 'react'
import {
  Briefcase,
  CheckCircle2,
  Heart,
  MessageSquareText,
  Search,
  Sparkles,
  UserPlus,
  Wallet,
} from 'lucide-react'
import { formatRupiah } from '../data'
import type { FreelancerDirectoryItem } from '../../lib/workspaceApi'

type Props = {
  activeProjectId: number | null
  activeProjectTitle: string | null
  candidates: FreelancerDirectoryItem[]
  isLoading: boolean
  errorMessage: string | null
  busyUserId: number | null
  onRetry: () => void
  onFilterChange: (filters: { q: string; maxRate: number }) => void
  onToggleInvite: (candidate: FreelancerDirectoryItem) => Promise<void>
  onOpenChat?: () => void
}

type SortMode = 'rekomendasi' | 'tarif'

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'F'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[1][0]).toUpperCase()
}

function splitSkills(raw: string): string[] {
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
}

function getMatchReasons(candidate: FreelancerDirectoryItem, needText: string, maxRate: number): string[] {
  const skills = splitSkills(candidate.skills)
  const tokens = needText
    .toLowerCase()
    .split(/[^a-z0-9+]+/)
    .filter((t) => t.length >= 2)
  const matchedSkills = skills.filter((skill) =>
    tokens.some((token) => skill.toLowerCase().includes(token) || token.includes(skill.toLowerCase())),
  )

  const reasons: string[] = []
  if (matchedSkills.length > 0) {
    reasons.push(`Cocok pada keahlian: ${matchedSkills.join(', ')}.`)
  } else if (skills.length > 0) {
    reasons.push(`Keahlian terdaftar: ${skills.slice(0, 3).join(', ')}.`)
  }
  if (maxRate > 0 && candidate.rate <= maxRate) {
    reasons.push(`Tarif dasar (${formatRupiah(candidate.rate)}/fitur) masuk anggaran filter Anda.`)
  }
  reasons.push('Profil freelancer telah dilengkapi dan dapat langsung diundang ke proyek.')
  return reasons
}

export default function CandidateFinderTab({
  activeProjectId,
  activeProjectTitle,
  candidates,
  isLoading,
  errorMessage,
  busyUserId,
  onRetry,
  onFilterChange,
  onToggleInvite,
  onOpenChat,
}: Props) {
  const [needText, setNeedText] = useState('')
  const [budgetText, setBudgetText] = useState('')
  const [appliedNeed, setAppliedNeed] = useState('')
  const [appliedBudget, setAppliedBudget] = useState(0)
  const [sortBy, setSortBy] = useState<SortMode>('rekomendasi')
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [actionError, setActionError] = useState('')

  const sorted = [...candidates].sort((a, b) =>
    sortBy === 'tarif' ? a.rate - b.rate : 0,
  )
  const activeCandidate =
    sorted.find((c) => c.user_id === selectedId) ?? sorted[0] ?? null

  function handleSearch(event: FormEvent) {
    event.preventDefault()
    const cleanNeed = needText.trim()
    const digits = budgetText.replace(/\D/g, '')
    const maxRate = digits ? Number(digits) : 0
    setAppliedNeed(cleanNeed)
    setAppliedBudget(maxRate)
    onFilterChange({ q: cleanNeed, maxRate })
  }

  async function handleInviteClick(candidate: FreelancerDirectoryItem) {
    setActionError('')
    try {
      await onToggleInvite(candidate)
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Gagal memperbarui undangan.')
    }
  }

  return (
    <div className="tbc-fl-wrap">
      <div className="tbc-fl-main">
        <section className="tbc-fl-hero" aria-label="Cari freelancer">
          <div className="tbc-fl-hero-copy">
            <h2>
              Temukan Talenta Terbaik untuk <span>Proyek Anda</span>
            </h2>
            <p>
              {activeProjectTitle
                ? `Undang freelancer langsung ke proyek #${activeProjectId} · ${activeProjectTitle}.`
                : 'Jelajahi freelancer terdaftar berdasarkan keahlian dan tarif dasar.'}
            </p>
          </div>
          <span className="tbc-status tbc-status-ok">Direktori Aktif</span>
        </section>

        <form className="tbc-fl-search-row" onSubmit={handleSearch}>
          <label className="tbc-fl-search-box" aria-label="Cari keahlian freelancer">
            <Search size={16} aria-hidden="true" />
            <input
              type="search"
              value={needText}
              onChange={(e) => setNeedText(e.target.value)}
              placeholder='Cari nama atau keahlian, misal "React", "UI/UX"...'
            />
          </label>
          <input
            className="tbc-fl-budget-input"
            inputMode="numeric"
            aria-label="Tarif maksimal"
            value={budgetText}
            onChange={(e) => setBudgetText(e.target.value)}
            placeholder="Maks. Rp/fitur"
          />
          <button type="submit" className="tbc-btn tbc-btn-primary tbc-fl-search-btn">
            Cari
          </button>
        </form>

        <div className="tbc-fl-filter-bar">
          <span className="text-[12.5px] text-[#475569]">
            Ditemukan <strong>{sorted.length}</strong> freelancer terdaftar
          </span>
          <select
            aria-label="Urutkan freelancer"
            className="tbc-sort-select"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortMode)}
          >
            <option value="rekomendasi">Urutkan: Rekomendasi</option>
            <option value="tarif">Urutkan: Tarif terendah</option>
          </select>
        </div>

        {actionError && (
          <p role="alert" className="tbc-notice-err m-0">{actionError}</p>
        )}

        <section className="tbc-surface tbc-fl-list-card" aria-label="Daftar kandidat freelancer">
          {isLoading ? (
            <div className="tbc-surface-pad text-[13px] text-[#475569]">
              Memuat direktori freelancer...
            </div>
          ) : errorMessage ? (
            <div className="tbc-surface-pad grid gap-3 justify-items-start">
              <p role="alert" className="tbc-notice-err m-0">{errorMessage}</p>
              <button type="button" className="tbc-btn tbc-btn-secondary tbc-btn-sm" onClick={onRetry}>
                Coba lagi
              </button>
            </div>
          ) : sorted.length === 0 ? (
            <div className="tbc-surface-pad text-[13px] text-[#475569]">
              Belum ada freelancer yang cocok dengan filter pencarian ini.
            </div>
          ) : (
            <div className="tbc-fl-list">
              {sorted.map((candidate) => {
                const isSelected = activeCandidate?.user_id === candidate.user_id
                const skills = splitSkills(candidate.skills)
                const shownSkills = skills.slice(0, 3)
                const extraSkills = Math.max(0, skills.length - shownSkills.length)
                const busy = busyUserId === candidate.user_id

                return (
                  <article
                    key={candidate.user_id}
                    className={isSelected ? 'tbc-fl-item is-selected' : 'tbc-fl-item'}
                    onClick={() => setSelectedId(candidate.user_id)}
                  >
                    <span className="tbc-fl-avatar" aria-hidden="true">
                      {getInitials(candidate.display_name)}
                    </span>

                    <div className="tbc-fl-item-info">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3>{candidate.display_name}</h3>
                        <span className={candidate.invited ? 'tbc-status tbc-status-info' : 'tbc-status tbc-status-ok'}>
                          {candidate.invited ? 'Diundang' : 'Tersedia'}
                        </span>
                      </div>
                      <p className="tbc-fl-role">Freelancer TrustBridge</p>
                      <p className="tbc-fl-exp">{candidate.description || 'Deskripsi belum dicantumkan'}</p>
                    </div>

                    <div className="tbc-fl-skills-inline">
                      {shownSkills.map((skill) => (
                        <span key={skill} className="tbc-fl-skill-chip">
                          {skill}
                        </span>
                      ))}
                      {extraSkills > 0 && (
                        <span className="tbc-fl-skill-more">+{extraSkills}</span>
                      )}
                    </div>

                    <div className="tbc-fl-price">
                      <span>Tarif dasar</span>
                      <strong>{formatRupiah(candidate.rate)}</strong>
                    </div>

                    <div className="tbc-fl-item-actions">
                      <button
                        type="button"
                        disabled={busy || !activeProjectId}
                        className={candidate.invited ? 'tbc-fl-heart is-active' : 'tbc-fl-heart'}
                        aria-label={
                          candidate.invited
                            ? `Hapus ${candidate.display_name} dari proyek`
                            : `Undang ${candidate.display_name} ke proyek`
                        }
                        onClick={(e) => {
                          e.stopPropagation()
                          void handleInviteClick(candidate)
                        }}
                      >
                        <Heart size={16} fill={candidate.invited ? 'currentColor' : 'none'} />
                      </button>
                      <button
                        type="button"
                        className="tbc-btn tbc-btn-primary tbc-btn-sm"
                        onClick={(e) => {
                          e.stopPropagation()
                          setSelectedId(candidate.user_id)
                        }}
                      >
                        Lihat Profil
                      </button>
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </section>
      </div>

      {activeCandidate && (
        <aside className="tbc-surface tbc-fl-detail" aria-label="Detail profil freelancer">
          <div className="tbc-fl-detail-head">
            <span className="tbc-fl-avatar is-lg" aria-hidden="true">
              {getInitials(activeCandidate.display_name)}
            </span>
            <div className="min-w-0 flex-1">
              <h2>{activeCandidate.display_name}</h2>
              <p>Freelancer TrustBridge</p>
              <span className={activeCandidate.invited ? 'tbc-status tbc-status-info' : 'tbc-status tbc-status-ok'}>
                {activeCandidate.invited ? 'Diundang' : 'Tersedia'}
              </span>
            </div>
          </div>

          <div className="tbc-fl-detail-stats">
            <div>
              <Briefcase size={15} className="text-[#0b63e5]" aria-hidden="true" />
              <span>Profil</span>
              <strong>{activeCandidate.description ? 'Lengkap' : 'Dasar'}</strong>
            </div>
            <div>
              <Wallet size={15} className="text-[#059669]" aria-hidden="true" />
              <span>Tarif dasar</span>
              <strong>{formatRupiah(activeCandidate.rate)}/fitur</strong>
            </div>
          </div>

          <div className="tbc-fl-detail-section">
            <h3 className="inline-flex items-center gap-1.5">
              <Sparkles size={14} className="text-[#0b63e5]" aria-hidden="true" />
              Alasan Kecocokan
            </h3>
            <ul className="tbc-fl-reasons">
              {getMatchReasons(activeCandidate, appliedNeed, appliedBudget).map((reason) => (
                <li key={reason}>
                  <CheckCircle2 size={14} className="text-[#059669]" aria-hidden="true" />
                  <span>{reason}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="tbc-fl-detail-section">
            <h3>Keahlian</h3>
            <div className="flex flex-wrap gap-1.5">
              {splitSkills(activeCandidate.skills).length > 0 ? (
                splitSkills(activeCandidate.skills).map((skill) => (
                  <span key={skill} className="tbc-fl-skill-chip">
                    {skill}
                  </span>
                ))
              ) : (
                <span className="text-[12.5px] text-[#64748b]">Belum ada keahlian dicantumkan.</span>
              )}
            </div>
          </div>

          {activeCandidate.portfolio_url && (
            <div className="tbc-fl-detail-section">
              <h3>Portofolio</h3>
              <a
                href={activeCandidate.portfolio_url}
                target="_blank"
                rel="noreferrer"
                className="text-[12.5px] font-bold text-[#0369a1] break-all underline"
              >
                {activeCandidate.portfolio_url}
              </a>
            </div>
          )}

          <div className="tbc-fl-detail-actions">
            {onOpenChat && (
              <button
                type="button"
                className="tbc-btn tbc-btn-secondary tbc-btn-sm"
                onClick={onOpenChat}
              >
                <MessageSquareText size={15} aria-hidden="true" />
                Kirim Pesan
              </button>
            )}
            <button
              type="button"
              disabled={busyUserId === activeCandidate.user_id || !activeProjectId}
              className={
                activeCandidate.invited
                  ? 'tbc-btn tbc-btn-danger tbc-btn-sm'
                  : 'tbc-btn tbc-btn-primary tbc-btn-sm'
              }
              onClick={() => void handleInviteClick(activeCandidate)}
            >
              <UserPlus size={15} aria-hidden="true" />
              {busyUserId === activeCandidate.user_id
                ? 'Memproses...'
                : activeCandidate.invited
                  ? 'Batalkan Undangan'
                  : 'Ajak ke Proyek'}
            </button>
          </div>
        </aside>
      )}
    </div>
  )
}
