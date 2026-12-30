import { FileSearch, RefreshCw } from 'lucide-react'
import { Button } from '../ui/button'
import type { ProjectAnalysis } from '../../lib/analysisApi'
import { useAnalysisStream } from '../../hooks/useAnalysisStream'
import { RecommendationCard } from './RecommendationCard'

export function AnalysisConsent({ ai }: { ai: ProjectAnalysis }) {
  const { agreement, consent, jobs } = ai
  const g = agreement.data
  if (!ai.projectId) return null
  if (agreement.isError || jobs.isError) return <p role="alert">Analisis belum dapat dimuat. Mencoba lagi…</p>
  if (!g) return <div role="status" className="py-2 text-sm text-slate-700">Memuat pengaturan analisis...</div>
  return (
    <div className="my-2 rounded-md bg-sky-50 px-3 py-2 text-sm text-slate-800">
      {!g.enabled && <div>Analisis AI belum diaktifkan di server.</div>}
      {g.problem && <div>{g.problem}</div>}
      {ai.targets.length > 1 && <label className="block">Milestone untuk tarif <select className="max-w-full rounded border p-2" value={ai.target?.id ?? 0} onChange={event=>ai.choose(Number(event.target.value))}><option value={0}>Pilih milestone</option>{ai.targets.map(t=><option key={t.id} value={t.id}>{t.title}</option>)}</select></label>}
      {((g.enabled && !g.problem) || g.consent) && (
        <label className="flex cursor-pointer items-start gap-2 py-1">
          <input type="checkbox" className="mt-1 size-4 shrink-0 cursor-pointer accent-[#095c94]"
            checked={consent.isPending ? consent.variables : g.consent} disabled={consent.isPending}
            onChange={event => consent.mutate(event.target.checked)} />
          <span>Saya setuju Gemini menganalisis pesan yang dipilih, kesepakatan {g.version}, riwayat revisi, dan tarif.</span>
        </label>
      )}
      {g.enabled && g.consent && !g.ready && !g.problem && <div>Menunggu persetujuan pihak lain.</div>}
      {consent.error && <div role="alert">{consent.error.message}</div>}
    </div>
  )
}

const stages: Record<number, string> = {
  0: 'Menunggu antrean',
  15: 'Membaca data proyek',
  30: 'Memeriksa kesepakatan dan revisi',
  45: 'Memeriksa tarif',
  65: 'Menganalisis permintaan',
  85: 'Menyimpan perhitungan',
}

export function AnalysisPanel({ ai, messageId }: { ai: ProjectAnalysis; messageId: number }) {
  const job = ai.byMessage.get(messageId)
  useAnalysisStream(ai.projectId, job)
  const { start, agreement } = ai
  const busy = job?.state === 'running' || job?.state === 'queued'
  const submitting = start.variables === messageId && start.isPending
  const canStart = (ai.targets.length < 2 || ai.target) && agreement.data?.ready && agreement.data.enabled && !agreement.isError && !ai.jobs.isError && !ai.consent.isPending
  if (!job && !canStart) return null
  return (
    <div className="mt-1 grid min-w-0 gap-1 text-sm text-slate-900">
      {busy && (
        <div role="status" className="grid gap-1 rounded-md bg-sky-50 p-2">
          <span>{job.state === 'queued' ? stages[0] : stages[job.progress]} · {job.progress}%</span>
          <progress value={job.progress} max={100} aria-label="Progres analisis" className="h-2 w-full accent-[#095c94]" />
        </div>
      )}
      {job?.result && <RecommendationCard result={job.result} agreement={agreement.data} />}
      {job?.error && <div role="alert" className="text-red-800">{job.error}</div>}
      {start.variables === messageId && start.error && <div role="alert" className="text-red-800">{start.error.message}</div>}
      {!busy && canStart && (
        <Button type="button" variant="outline" disabled={start.isPending}
          className="w-fit max-w-full cursor-pointer focus-visible:outline-2 focus-visible:outline-sky-800 border-sky-200 bg-white text-[#07588d] hover:bg-sky-50"
          onClick={() => start.mutate(messageId)}>
          {job ? <RefreshCw aria-hidden /> : <FileSearch aria-hidden />}
          {submitting ? 'Mengirim…' : job ? 'Analisis ulang' : 'Analisis AI'}
        </Button>
      )}
    </div>
  )
}
