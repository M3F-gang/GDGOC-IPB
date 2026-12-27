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
import { formatRupiah, matchCandidates } from '../data'
import type { CustomerProjectState } from '../types'

type Props = {
  project: CustomerProjectState
  onToggleInvite: (candidateId: string) => void
  onOpenChat?: () => void
}

type AvailabilityFilter = 'semua' | 'Tersedia' | 'Terbatas'
type SortMode = 'rekomendasi' | 'tarif'

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'F'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[1][0]).toUpperCase()
}

export default function CandidateFinderTab({
  project,
  onToggleInvite,
  onOpenChat,
}: Props) {
  const [needText, setNeedText] = useState('')
  const [budgetText, setBudgetText] = useState('2500000')
  const [appliedNeed, setAppliedNeed] = useState(
    'Website profil perusahaan responsif dengan React dan Tailwind CSS',
  )
  const [appliedBudget, setAppliedBudget] = useState(2_500_000)
  const [availabilityFilter, setAvailabilityFilter] =
    useState<AvailabilityFilter>('semua')
  const [sortBy, setSortBy] = useState<SortMode>('rekomendasi')
  const [selectedId, setSelectedId] = useState<string>(
    () => project.candidates[0]?.id ?? '',
  )

  const matches = matchCandidates(project.candidates, appliedNeed, appliedBudget)
    .filter(
      ({ candidate }) =>
        availabilityFilter === 'semua' ||
        candidate.availability === availabilityFilter,
    )
    .sort((a, b) =>
      sortBy === 'tarif' ? a.candidate.budgetMin - b.candidate.budgetMin : 0,
    )

  const activeMatch =
    matches.find((m) => m.candidate.id === selectedId) ?? matches[0] ?? null

  function handleSearch(event: FormEvent) {
    event.preventDefault()
    setAppliedNeed(needText.trim())
    const digits = budgetText.replace(/\D/g, '')
    setAppliedBudget(digits ? Number(digits) : 0)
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
              Cocokkan kebutuhan proyek dengan kandidat berdasarkan keahlian, anggaran, dan
              ketersediaan.
            </p>
          </div>
          <span className="tbc-status tbc-status-warn">Profil fiktif (demo)</span>
        </section>

        <form className="tbc-fl-search-row" onSubmit={handleSearch}>
          <label className="tbc-fl-search-box" aria-label="Cari keahlian freelancer">
            <Search size={16} aria-hidden="true" />
            <input
              type="search"
              value={needText}
              onChange={(e) => setNeedText(e.target.value)}
              placeholder='Cari keahlian, misal "React", "UI/UX", "Tailwind"...'
            />
          </label>
          <input
            className="tbc-fl-budget-input"
            inputMode="numeric"
            aria-label="Anggaran maksimal"
            value={budgetText}
            onChange={(e) => setBudgetText(e.target.value)}
            placeholder="Maks. Rp"
          />
          <button type="submit" className="tbc-btn tbc-btn-primary tbc-fl-search-btn">
            Cari
          </button>
        </form>

        <div className="tbc-fl-filter-bar">
          <div className="tbc-filter-group" role="group" aria-label="Filter ketersediaan">
            {(
              [
                ['semua', 'Semua'],
                ['Tersedia', 'Tersedia'],
                ['Terbatas', 'Terbatas'],
              ] as [AvailabilityFilter, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={availabilityFilter === key ? 'tbc-pill-btn is-active' : 'tbc-pill-btn'}
                onClick={() => setAvailabilityFilter(key)}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="tbc-fl-sort-wrap">
            <span>Ditemukan <strong>{matches.length}</strong> freelancer</span>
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
        </div>

        <section className="tbc-surface tbc-fl-list-card" aria-label="Daftar kandidat freelancer">
          {matches.length === 0 ? (
            <div className="tbc-surface-pad text-[13px] text-[#475569]">
              Tidak ada freelancer yang cocok dengan filter ini.
            </div>
          ) : (
            <div className="tbc-fl-list">
              {matches.map(({ candidate }) => {
                const isSelected = activeMatch?.candidate.id === candidate.id
                const shownSkills = candidate.skills.slice(0, 3)
                const extraSkills = Math.max(0, candidate.skills.length - shownSkills.length)

                return (
                  <article
                    key={candidate.id}
                    className={isSelected ? 'tbc-fl-item is-selected' : 'tbc-fl-item'}
                    onClick={() => setSelectedId(candidate.id)}
                  >
                    <span className="tbc-fl-avatar" aria-hidden="true">
                      {getInitials(candidate.displayName)}
                    </span>

                    <div className="tbc-fl-item-info">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3>{candidate.displayName}</h3>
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
                      <p className="tbc-fl-role">{candidate.roleTitle}</p>
                      <p className="tbc-fl-exp">{candidate.experience}</p>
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
                      <span>Mulai dari</span>
                      <strong>{formatRupiah(candidate.budgetMin)}</strong>
                    </div>

                    <div className="tbc-fl-item-actions">
                      <button
                        type="button"
                        className={candidate.invited ? 'tbc-fl-heart is-active' : 'tbc-fl-heart'}
                        aria-label={
                          candidate.invited
                            ? `Hapus ${candidate.displayName} dari favorit`
                            : `Simpan ${candidate.displayName} ke favorit`
                        }
                        onClick={(e) => {
                          e.stopPropagation()
                          onToggleInvite(candidate.id)
                        }}
                      >
                        <Heart size={16} fill={candidate.invited ? 'currentColor' : 'none'} />
                      </button>
                      <button
                        type="button"
                        className="tbc-btn tbc-btn-primary tbc-btn-sm"
                        onClick={(e) => {
                          e.stopPropagation()
                          setSelectedId(candidate.id)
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

      {activeMatch && (
        <aside className="tbc-surface tbc-fl-detail" aria-label="Detail profil freelancer">
          <div className="tbc-fl-detail-head">
            <span className="tbc-fl-avatar is-lg" aria-hidden="true">
              {getInitials(activeMatch.candidate.displayName)}
            </span>
            <div className="min-w-0 flex-1">
              <h2>{activeMatch.candidate.displayName}</h2>
              <p>{activeMatch.candidate.roleTitle}</p>
              <span
                className={
                  activeMatch.candidate.availability === 'Tersedia'
                    ? 'tbc-status tbc-status-ok'
                    : 'tbc-status tbc-status-warn'
                }
              >
                {activeMatch.candidate.availability}
              </span>
            </div>
            <button
              type="button"
              className={activeMatch.candidate.invited ? 'tbc-fl-heart is-active' : 'tbc-fl-heart'}
              aria-label={
                activeMatch.candidate.invited
                  ? 'Hapus dari favorit'
                  : 'Simpan ke favorit'
              }
              onClick={() => onToggleInvite(activeMatch.candidate.id)}
            >
              <Heart size={16} fill={activeMatch.candidate.invited ? 'currentColor' : 'none'} />
            </button>
          </div>

          <div className="tbc-fl-detail-stats">
            <div>
              <Briefcase size={15} className="text-[#0b63e5]" aria-hidden="true" />
              <span>Pengalaman</span>
              <strong>{activeMatch.candidate.experience}</strong>
            </div>
            <div>
              <Wallet size={15} className="text-[#059669]" aria-hidden="true" />
              <span>Kisaran Tarif</span>
              <strong>
                {formatRupiah(activeMatch.candidate.budgetMin)} -{' '}
                {formatRupiah(activeMatch.candidate.budgetMax)}
              </strong>
            </div>
          </div>

          <div className="tbc-fl-detail-section">
            <h3 className="inline-flex items-center gap-1.5">
              <Sparkles size={14} className="text-[#0b63e5]" aria-hidden="true" />
              Alasan Kecocokan
            </h3>
            <ul className="tbc-fl-reasons">
              {activeMatch.reasons.map((reason) => (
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
              {activeMatch.candidate.skills.map((skill) => (
                <span key={skill} className="tbc-fl-skill-chip">
                  {skill}
                </span>
              ))}
            </div>
          </div>

          <div className="tbc-fl-detail-section">
            <h3>Catatan Portofolio</h3>
            <p className="m-0 text-[12.5px] leading-relaxed text-[#475569]">
              {activeMatch.candidate.portfolioNote}
            </p>
          </div>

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
              className={
                activeMatch.candidate.invited
                  ? 'tbc-btn tbc-btn-danger tbc-btn-sm'
                  : 'tbc-btn tbc-btn-primary tbc-btn-sm'
              }
              onClick={() => onToggleInvite(activeMatch.candidate.id)}
            >
              <UserPlus size={15} aria-hidden="true" />
              {activeMatch.candidate.invited ? 'Batalkan Undangan' : 'Ajak ke Proyek'}
            </button>
          </div>
        </aside>
      )}
    </div>
  )
}
