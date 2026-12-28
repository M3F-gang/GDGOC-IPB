import { useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { formatLatency, getAiStatusBadge } from '@/lib/admin-format'
import type { AiAnalysisItem, AiFilterKey } from '@/types/admin'

interface AiObservabilityTabProps {
  analyses: AiAnalysisItem[]
  selectedAnalysisId: string | null
  onInspectAnalysis: (analysisId: string, triggerElement: HTMLElement | null) => void
}

const FILTER_OPTIONS: Array<{ key: AiFilterKey; label: string }> = [
  { key: 'semua', label: 'Semua' },
  { key: 'tinjauan_manual', label: 'Tinjauan Manual' },
  { key: 'prompt_injection', label: 'Prompt Injection' },
  { key: 'selesai', label: 'Selesai' },
]

function matchesFilter(item: AiAnalysisItem, filterKey: AiFilterKey): boolean {
  switch (filterKey) {
    case 'semua':
      return true
    case 'tinjauan_manual':
      return item.status === 'tinjauan_manual'
    case 'prompt_injection':
      return item.status === 'indikasi_prompt_injection'
    case 'selesai':
      return item.status === 'selesai_grounded' || item.status === 'sudah_ditinjau'
  }
}

export function AiObservabilityTab({
  analyses,
  selectedAnalysisId,
  onInspectAnalysis,
}: AiObservabilityTabProps) {
  const [searchQuery, setSearchQuery] = useState('')
  const [activeFilter, setActiveFilter] = useState<AiFilterKey>('semua')

  const filteredAnalyses = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    return analyses.filter((item) => {
      if (!matchesFilter(item, activeFilter)) return false
      if (!query) return true
      return (
        item.id.toLowerCase().includes(query) ||
        item.projectId.toLowerCase().includes(query) ||
        item.projectName.toLowerCase().includes(query) ||
        item.userInternalId.toLowerCase().includes(query)
      )
    })
  }, [analyses, activeFilter, searchQuery])

  return (
    <div className="tb-fade-in space-y-5">
      <div>
        <h1 className="text-[20px] font-bold tracking-tight text-[#0B2545]">Log AI</h1>
        <p className="mt-1 text-[13px] text-[#4B6584]">
          Pantau aktivitas agen, batas siklus 5/5, dan deteksi pesan mencurigakan.
        </p>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-[280px]">
          <label htmlFor="ai-log-search" className="sr-only">
            Cari ID log, proyek, atau pengguna
          </label>
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#627D98]"
          />
          <input
            id="ai-log-search"
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Cari ID log atau proyek..."
            className="min-h-[44px] w-full rounded-lg border border-[#D2E6EE] bg-white py-1.5 pr-3 pl-9 text-[13px] text-[#0B2545] placeholder:text-[#627D98] focus:border-[#0096B4] sm:min-h-[38px]"
          />
        </div>

        <div role="group" aria-label="Filter status log AI" className="flex flex-wrap gap-1.5">
          {FILTER_OPTIONS.map((option) => {
            const selected = activeFilter === option.key
            return (
              <button
                key={option.key}
                type="button"
                aria-pressed={selected}
                onClick={() => setActiveFilter(option.key)}
                className={`min-h-[44px] rounded-full border px-3 py-1 text-[12px] font-semibold transition-colors sm:min-h-[34px] ${
                  selected
                    ? 'border-[#134074] bg-[#134074] text-white'
                    : 'border-[#D2E6EE] bg-white text-[#4B6584] hover:bg-[#E0F2F7] hover:text-[#0B2545]'
                }`}
              >
                {option.label}
              </button>
            )
          })}
        </div>
      </div>

      <section aria-label="Daftar log analisis AI" className="tb-admin-card overflow-hidden">
        <div className="tb-admin-table-scroll">
          <table className="w-full min-w-[700px] border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-[#E6F0F4] bg-[#F7FBFC] text-[11px] font-semibold text-[#4B6584]">
                <th scope="col" className="px-5 py-3">ID</th>
                <th scope="col" className="px-4 py-3">Proyek</th>
                <th scope="col" className="px-4 py-3">Ringkasan Tool</th>
                <th scope="col" className="px-4 py-3">Siklus</th>
                <th scope="col" className="px-4 py-3">Status</th>
                <th scope="col" className="px-5 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDF4F7]">
              {filteredAnalyses.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center">
                    <p className="text-[13px] font-semibold text-[#0B2545]">
                      Tidak ada log yang cocok.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('')
                        setActiveFilter('semua')
                      }}
                      className="mt-2.5 min-h-[44px] rounded-lg border border-[#D2E6EE] bg-white px-3 py-1 text-[12px] font-semibold text-[#134074] hover:bg-[#E0F2F7] sm:min-h-[34px]"
                    >
                      Reset Filter
                    </button>
                  </td>
                </tr>
              ) : (
                filteredAnalyses.map((item) => {
                  const statusBadge = getAiStatusBadge(item.status)
                  const isSelected = selectedAnalysisId === item.id
                  const isLimitHit = item.cycleLabel.includes('BATAS')

                  return (
                    <tr
                      key={item.id}
                      onClick={(event) => onInspectAnalysis(item.id, event.currentTarget)}
                      className={`cursor-pointer transition-colors ${
                        isSelected ? 'bg-[#E0F2F7]/60' : 'hover:bg-[#F7FBFC]'
                      }`}
                    >
                      <td className="px-5 py-4 align-middle whitespace-nowrap">
                        <span className="font-mono-tb font-semibold text-[#134074]">{item.id}</span>
                        <span className="font-mono-tb block text-[11px] text-[#4B6584]">
                          {item.userInternalId}
                        </span>
                      </td>

                      <td className="px-4 py-4 align-middle">
                        <p className="font-semibold text-[#0B2545]">{item.projectName}</p>
                        <p className="font-mono-tb text-[11px] text-[#4B6584]">{item.projectId}</p>
                      </td>

                      <td className="px-4 py-4 align-middle text-[12px] text-[#4B6584]">
                        {item.toolSummary}
                      </td>

                      <td className="px-4 py-4 align-middle whitespace-nowrap">
                        <span
                          className={`font-mono-tb inline-flex rounded border px-2 py-0.5 text-[11px] font-semibold ${
                            isLimitHit
                              ? 'border-[#F5B8A8] bg-[#FFF1ED] text-[#A33D26]'
                              : 'border-[#DCEBF1] bg-[#F4F9FC] text-[#0B2545]'
                          }`}
                        >
                          {item.cycleLabel}
                        </span>
                        <span className="font-mono-tb mt-1 block text-[11px] text-[#4B6584]">
                          {formatLatency(item.latencySeconds)}
                        </span>
                      </td>

                      <td className="px-4 py-4 align-middle whitespace-nowrap">
                        <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusBadge.className}`}>
                          {statusBadge.label}
                        </span>
                      </td>

                      <td className="px-5 py-4 align-middle text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation()
                            onInspectAnalysis(item.id, event.currentTarget)
                          }}
                          className="min-h-[44px] rounded-lg border border-[#D2E6EE] bg-white px-3 py-1 text-[12px] font-semibold text-[#134074] transition-colors hover:bg-[#E0F2F7] sm:min-h-[34px]"
                        >
                          Inspeksi
                        </button>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
