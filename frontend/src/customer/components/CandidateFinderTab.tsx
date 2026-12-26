import { useState, type FormEvent } from 'react'
import { formatRupiah, matchCandidates } from '../data'
import type { CustomerProjectState } from '../types'

type Props = {
  project: CustomerProjectState
  onToggleInvite: (candidateId: string) => void
}

export default function CandidateFinderTab({ project, onToggleInvite }: Props) {
  const [needText, setNeedText] = useState(
    'Website profil perusahaan responsif dengan React dan Tailwind CSS',
  )
  const [budgetText, setBudgetText] = useState('2500000')
  const [appliedNeed, setAppliedNeed] = useState(needText)
  const [appliedBudget, setAppliedBudget] = useState(2_500_000)

  const matches = matchCandidates(project.candidates, appliedNeed, appliedBudget)

  function handleSearch(event: FormEvent) {
    event.preventDefault()
    setAppliedNeed(needText.trim())
    const digits = budgetText.replace(/\D/g, '')
    setAppliedBudget(digits ? Number(digits) : 0)
  }

  return (
    <div className="grid gap-5">
      <section className="tbc-surface" aria-labelledby="finder-heading">
        <div className="tbc-surface-head">
          <div>
            <h2 id="finder-heading">Filter kebutuhan proyek</h2>
            <p>Agen menampilkan alasan kecocokan berdasarkan keahlian, anggaran, dan ketersediaan.</p>
          </div>
          <span className="tbc-status tbc-status-warn">Profil fiktif</span>
        </div>

        <form
          className="tbc-surface-pad grid gap-3 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto] md:items-end"
          onSubmit={handleSearch}
        >
          <label className="tbc-label">
            Kebutuhan proyek & teknologi
            <input
              className="tbc-input"
              value={needText}
              onChange={(e) => setNeedText(e.target.value)}
              placeholder="Contoh: Dashboard admin dengan React dan MySQL"
            />
          </label>
          <label className="tbc-label">
            Anggaran maksimal (Rp)
            <input
              className="tbc-input"
              inputMode="numeric"
              value={budgetText}
              onChange={(e) => setBudgetText(e.target.value)}
              placeholder="Contoh: 2500000"
            />
          </label>
          <button type="submit" className="tbc-btn tbc-btn-cobalt">
            Cari kandidat
          </button>
        </form>
      </section>

      <section className="tbc-ledger" aria-label="Daftar kandidat freelancer">
        <div className="tbc-surface-head">
          <div>
            <h2>Hasil pencocokan ({matches.length} kandidat)</h2>
            <p>Diurutkan berdasarkan kecocokan keahlian dan anggaran. Seluruh profil adalah data demo.</p>
          </div>
        </div>

        <div>
          {matches.map(({ candidate, reasons }) => (
            <article key={candidate.id} className="tbc-candidate-row">
              <div className="grid gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="m-0 text-[15px] font-extrabold text-[#0f172a]">
                    {candidate.displayName}
                  </h3>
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
                <p className="m-0 text-[13px] font-semibold text-[#08497b]">{candidate.roleTitle}</p>
                <p className="m-0 text-[12.5px] text-[#475569]">{candidate.experience}</p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {candidate.skills.map((skill) => (
                    <span key={skill} className="tbc-chip">{skill}</span>
                  ))}
                </div>
              </div>

              <div className="grid gap-1.5 text-[12.5px]">
                <strong className="text-[#0f172a]">
                  Tarif: {formatRupiah(candidate.budgetMin)} - {formatRupiah(candidate.budgetMax)}
                </strong>
                <ul className="m-0 list-disc pl-4 text-[#334155] grid gap-0.5">
                  {reasons.map((reason) => (
                    <li key={reason}>{reason}</li>
                  ))}
                </ul>
                <span className="text-[11.5px] text-[#475569]">{candidate.portfolioNote}</span>
              </div>

              <div className="flex md:justify-end">
                <button
                  type="button"
                  className={candidate.invited ? 'tbc-btn tbc-btn-secondary' : 'tbc-btn tbc-btn-primary'}
                  onClick={() => onToggleInvite(candidate.id)}
                >
                  {candidate.invited ? 'Batalkan undangan' : 'Undang ke proyek'}
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  )
}
