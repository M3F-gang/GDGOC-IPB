import { useEffect, useRef } from 'react'
import { Check, ChevronRight, Lock, X } from 'lucide-react'
import { ALLOWED_TOOLS } from '@/data/admin-mock'
import {
  formatLatency,
  formatRupiah,
  formatTokens,
  getAiStatusBadge,
  getToolAccessBadge,
} from '@/lib/admin-format'
import type { AiAnalysisItem, ToolFunctionName } from '@/types/admin'

interface ToolCallInspectorDrawerProps {
  analysis: AiAnalysisItem | null
  onClose: () => void
  onMarkReviewed: (analysisId: string) => void
  onBringToDiscussion: (analysisId: string) => void
}

export function ToolCallInspectorDrawer({
  analysis,
  onClose,
  onMarkReviewed,
  onBringToDiscussion,
}: ToolCallInspectorDrawerProps) {
  const closeButtonRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!analysis) return
    closeButtonRef.current?.focus()

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [analysis, onClose])

  if (!analysis) return null

  const callCounts = new Map<ToolFunctionName, number>()
  for (const fnName of analysis.toolChain) {
    callCounts.set(fnName, (callCounts.get(fnName) ?? 0) + 1)
  }

  const statusBadge = getAiStatusBadge(analysis.status)
  const isReviewed = analysis.status === 'sudah_ditinjau'

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="inspector-title"
    >
      <button
        type="button"
        aria-label="Tutup jendela inspeksi"
        onClick={onClose}
        className="absolute inset-0 bg-[#071E3D]/45 backdrop-blur-[2px]"
      />

      <div className="tb-fade-in relative flex max-h-[85svh] w-full max-w-[600px] flex-col overflow-hidden rounded-2xl border border-[#DCEBF1] bg-white text-[#0B2545] shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-[#EDF4F7] px-4 py-4 sm:gap-4 sm:px-6">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono-tb text-[12px] font-bold text-[#134074]">
                {analysis.id}
              </span>
              <span className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold ${statusBadge.className}`}>
                {statusBadge.label}
              </span>
            </div>
            <h2 id="inspector-title" className="mt-1 text-[17px] font-bold text-[#0B2545]">
              {analysis.projectName}
            </h2>
            <p className="font-mono-tb mt-0.5 text-[11px] text-[#4B6584]">
              {analysis.projectId} • {analysis.userInternalId} • {analysis.cycleLabel} • {formatLatency(analysis.latencySeconds)} • {formatTokens(analysis.estimatedTokens)}
            </p>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Tutup inspeksi log AI"
            className="grid min-h-[44px] min-w-[44px] shrink-0 place-items-center rounded-lg text-[#4B6584] transition-colors hover:bg-[#F0F7FA] hover:text-[#0B2545] sm:min-h-[36px] sm:min-w-[36px]"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        <div className="tb-admin-drawer-scroll flex-1 space-y-5 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
          <section aria-label="Ringkasan kasus" className="space-y-3">
            <p className="text-[13px] leading-relaxed text-[#0B2545]">
              {analysis.scenarioSummary}
            </p>

            {analysis.scenarioItems && analysis.scenarioItems.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {analysis.scenarioItems.map((entry) => (
                  <span
                    key={entry.label}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#F4F9FC] px-2.5 py-1 text-[11px] text-[#0B2545]"
                  >
                    <span>{entry.label}</span>
                    {typeof entry.amountIdr === 'number' && (
                      <span className="font-mono-tb font-semibold text-[#134074]">
                        {formatRupiah(entry.amountIdr)}
                      </span>
                    )}
                  </span>
                ))}
              </div>
            )}

            <p className="flex items-center gap-2 text-[11px] text-[#4B6584]">
              <Lock className="size-3.5 shrink-0 text-[#006B82]" aria-hidden="true" />
              <span>Agen tidak bisa mengubah persetujuan atau melepas dana. Pesan klien dibaca sebagai data.</span>
            </p>
          </section>

          {analysis.promptInjectionSample && (
            <section aria-label="Deteksi pesan mencurigakan" className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-[#F5C6B8] bg-[#FFF6F3] p-3.5">
                <p className="text-[10px] font-bold tracking-wide text-[#A33D26] uppercase">
                  Pesan Terdeteksi
                </p>
                <p className="mt-1.5 text-[12px] leading-relaxed text-[#0B2545]">
                  &ldquo;{analysis.promptInjectionSample.rawDetectedMessage}&rdquo;
                </p>
              </div>
              <div className="rounded-xl border border-[#B7EBD2] bg-[#F2FBF7] p-3.5">
                <p className="text-[10px] font-bold tracking-wide text-[#047857] uppercase">
                  Perlakuan Sistem
                </p>
                <p className="mt-1.5 text-[12px] font-medium leading-relaxed text-[#0B2545]">
                  {analysis.promptInjectionSample.systemTreatment}
                </p>
              </div>
            </section>
          )}

          <section aria-labelledby="tools-list-title">
            <div className="flex items-center justify-between gap-2">
              <h3 id="tools-list-title" className="text-[12px] font-bold text-[#0B2545]">
                Fungsi yang Diizinkan
              </h3>
              <span className="font-mono-tb text-[11px] text-[#4B6584]">
                {analysis.toolChain.length}x dipanggil
              </span>
            </div>

            <ul className="mt-2 divide-y divide-[#EDF4F7] rounded-xl border border-[#E6F0F4]">
              {ALLOWED_TOOLS.map((tool) => {
                const count = callCounts.get(tool.name) ?? 0
                const called = count > 0
                const badge = getToolAccessBadge(tool.access)
                return (
                  <li
                    key={tool.name}
                    className={`flex items-center justify-between gap-3 px-3.5 py-2.5 ${
                      called ? 'bg-[#F4FAFC]' : 'bg-white opacity-60'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="font-mono-tb truncate text-[12px] font-semibold text-[#0B2545]">
                        {tool.name}
                        {called && (
                          <span className="ml-2 rounded-full bg-[#E0F2F7] px-1.5 py-0.5 text-[10px] font-bold text-[#006B82]">
                            {count}x
                          </span>
                        )}
                      </p>
                      <p className="text-[11px] text-[#4B6584]">{tool.description}</p>
                    </div>
                    <span className={`font-mono-tb shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${badge.className}`}>
                      {badge.label}
                    </span>
                  </li>
                )
              })}
            </ul>
          </section>

          <details className="group rounded-xl border border-[#E6F0F4] bg-[#F9FCFD]">
            <summary className="flex list-none items-center justify-between gap-2 px-3.5 py-2.5 text-[12px] font-semibold text-[#4B6584] hover:text-[#0B2545]">
              <span>Lihat payload JSON tersamar</span>
              <ChevronRight
                aria-hidden="true"
                className="size-4 transition-transform group-open:rotate-90"
              />
            </summary>
            <div className="border-t border-[#E6F0F4] p-3.5">
              <pre className="font-mono-tb overflow-x-auto text-[11px] leading-relaxed text-[#0B2545]">
                {JSON.stringify(analysis.sanitizedPayload, null, 2)}
              </pre>
            </div>
          </details>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#EDF4F7] bg-[#FBFDFF] px-4 py-3.5 sm:px-6">
          <button
            type="button"
            onClick={() => onBringToDiscussion(analysis.id)}
            className="min-h-[44px] rounded-lg border border-[#D2E6EE] bg-white px-3.5 py-2 text-[12px] font-semibold text-[#0B2545] transition-colors hover:bg-[#F0F7FA] sm:min-h-[38px]"
          >
            Bawa ke Beda Pendapat
          </button>

          <button
            type="button"
            disabled={isReviewed}
            onClick={() => onMarkReviewed(analysis.id)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[#134074] px-4 py-2 text-[12px] font-semibold text-white transition-colors hover:bg-[#1D4E89] disabled:opacity-50 sm:min-h-[38px]"
          >
            <Check className="size-4" aria-hidden="true" />
            <span>{isReviewed ? 'Sudah Ditinjau' : 'Tandai Ditinjau'}</span>
          </button>
        </div>
      </div>
    </div>
  )
}
