import { useState, type FormEvent } from 'react'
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
}

function getMatchReasons(candidate: FreelancerDirectoryItem, needText: string, maxRate: number): string[] {
  const skills = candidate.skills
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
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
}: Props) {
  const [needText, setNeedText] = useState('')
  const [budgetText, setBudgetText] = useState('')
  const [appliedNeed, setAppliedNeed] = useState('')
  const [appliedMaxRate, setAppliedMaxRate] = useState(0)
  const [actionError, setActionError] = useState('')
  const [feedback, setFeedback] = useState('')

  function handleSearch(event: FormEvent) {
    event.preventDefault()
    const cleanNeed = needText.trim()
    const digits = budgetText.replace(/\D/g, '')
    const maxRate = digits ? Number(digits) : 0
    setAppliedNeed(cleanNeed)
    setAppliedMaxRate(maxRate)
    onFilterChange({ q: cleanNeed, maxRate })
  }

  function handleReset() {
    setNeedText('')
    setBudgetText('')
    setAppliedNeed('')
    setAppliedMaxRate(0)
    onFilterChange({ q: '', maxRate: 0 })
  }

  async function handleInviteClick(candidate: FreelancerDirectoryItem) {
    setActionError('')
    setFeedback('')
    try {
      await onToggleInvite(candidate)
      setFeedback(
        candidate.invited
          ? `Undangan untuk ${candidate.display_name} dibatalkan.`
          : `Undangan untuk ${candidate.display_name} terkirim${activeProjectTitle ? ` pada proyek "${activeProjectTitle}"` : ''}.`,
      )
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Gagal memperbarui undangan freelancer.')
    }
  }

  return (
    <div className="grid gap-5">
      {feedback && <p role="status" className="tbc-notice-ok">{feedback}</p>}
      {actionError && <p role="alert" className="tbc-notice-err">{actionError}</p>}

      <section className="tbc-surface" aria-labelledby="finder-heading">
        <div className="tbc-surface-head">
          <div>
            <h2 id="finder-heading">Cari freelancer terdaftar</h2>
            <p>
              {activeProjectId !== null
                ? `Terhubung ke proyek #${activeProjectId}${activeProjectTitle ? ` · ${activeProjectTitle}` : ''}.`
                : 'Buat proyek terlebih dahulu agar tombol Undang langsung terhubung ke proyek Anda.'}
            </p>
          </div>
          <span className="tbc-status tbc-status-ok">Data Live</span>
        </div>

        <form
          className="tbc-surface-pad grid gap-3 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto] md:items-end"
          onSubmit={handleSearch}
        >
          <label className="tbc-label">
            Keahlian atau kata kunci
            <input
              className="tbc-input"
              value={needText}
              onChange={(e) => setNeedText(e.target.value)}
              placeholder="Contoh: React, Tailwind, MySQL"
            />
          </label>
          <label className="tbc-label">
            Tarif dasar maksimal (Rp/fitur)
            <input
              className="tbc-input"
              inputMode="numeric"
              value={budgetText}
              onChange={(e) => setBudgetText(e.target.value)}
              placeholder="Contoh: 750000"
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="submit" className="tbc-btn tbc-btn-cobalt">
              Cari kandidat
            </button>
            {(appliedNeed || appliedMaxRate > 0) && (
              <button type="button" className="tbc-btn tbc-btn-secondary" onClick={handleReset}>
                Reset
              </button>
            )}
          </div>
        </form>
      </section>

      <section className="tbc-ledger" aria-label="Daftar kandidat freelancer">
        <div className="tbc-surface-head">
          <div>
            <h2>Profil freelancer ({candidates.length})</h2>
            <p>Diambil langsung dari tabel profil freelancer di server tanpa mengekspos email.</p>
          </div>
        </div>

        {isLoading ? (
          <div role="status" className="tbc-surface-pad text-[13px] text-[#475569]">
            Memuat daftar freelancer dari server...
          </div>
        ) : errorMessage ? (
          <div role="alert" className="tbc-surface-pad grid gap-2.5 justify-items-start">
            <p className="m-0 text-[13px] font-semibold text-[#a11d12]">{errorMessage}</p>
            <button type="button" className="tbc-btn tbc-btn-secondary" onClick={onRetry}>
              Coba lagi
            </button>
          </div>
        ) : candidates.length === 0 ? (
          <div className="tbc-surface-pad text-[13px] text-[#475569]">
            {appliedNeed || appliedMaxRate > 0
              ? 'Tidak ada freelancer yang cocok dengan filter tersebut.'
              : 'Belum ada freelancer terdaftar yang melengkapi profil jasa.'}
          </div>
        ) : (
          <div>
            {candidates.map((candidate) => {
              const skills = candidate.skills
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean)
              const reasons = getMatchReasons(candidate, appliedNeed, appliedMaxRate)
              const isBusy = busyUserId === candidate.user_id

              return (
                <article key={candidate.user_id} className="tbc-candidate-row">
                  <div className="grid gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="m-0 text-[15px] font-extrabold text-[#0f172a]">
                        {candidate.display_name}
                      </h3>
                      <span
                        className={
                          candidate.invited
                            ? 'tbc-status tbc-status-ok'
                            : 'tbc-status tbc-status-info'
                        }
                      >
                        {candidate.invited ? 'Sudah diundang atau tergabung' : 'Profil aktif'}
                      </span>
                    </div>
                    <p className="m-0 text-[12.5px] text-[#475569]">{candidate.description}</p>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {skills.map((skill) => (
                        <span key={skill} className="tbc-chip">{skill}</span>
                      ))}
                    </div>
                  </div>

                  <div className="grid gap-1.5 text-[12.5px]">
                    <strong className="text-[#0f172a]">
                      Tarif dasar: {formatRupiah(candidate.rate)} / fitur
                    </strong>
                    <ul className="m-0 list-disc pl-4 text-[#334155] grid gap-0.5">
                      {reasons.map((reason) => (
                        <li key={reason}>{reason}</li>
                      ))}
                    </ul>
                    {candidate.portfolio_url && (
                      <a
                        href={candidate.portfolio_url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[11.5px] font-semibold text-[#0b5b98] underline break-all"
                      >
                        Portofolio: {candidate.portfolio_url}
                      </a>
                    )}
                  </div>

                  <div className="flex md:justify-end">
                    <button
                      type="button"
                      disabled={activeProjectId === null || isBusy}
                      className={candidate.invited ? 'tbc-btn tbc-btn-secondary' : 'tbc-btn tbc-btn-primary'}
                      onClick={() => void handleInviteClick(candidate)}
                    >
                      {isBusy
                        ? 'Memproses...'
                        : candidate.invited
                          ? 'Batalkan atau hapus'
                          : 'Undang ke proyek'}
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
