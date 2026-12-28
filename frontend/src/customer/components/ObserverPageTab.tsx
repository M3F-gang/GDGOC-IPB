import { useState, type FormEvent } from 'react'
import type { CustomerProjectState } from '../types'
import RepositoryPanel from '../../components/workspace/RepositoryPanel'
import MarkdownAnswer from '../../components/workspace/MarkdownAnswer'
import { useRepository } from '../../lib/repositoryApi'

type Props = {
  project: CustomerProjectState
  onAskObserver: (question: string) => Promise<void>
}

const QUICK_QUESTIONS = [
  'Sudah sampai mana?',
  'Sisa jatah revisi berapa?',
  'Total biaya proyek sekarang berapa?',
  'Apakah dashboard admin sudah dikerjakan?',
]

export default function ObserverPageTab({ project, onAskObserver }: Props) {
  const [question, setQuestion] = useState('')
  const [errorMsg, setErrorMsg] = useState('')
  const [pending, setPending] = useState(false)
  const numericId = Number(project.id)
  const projectId = Number.isFinite(numericId) && numericId > 0 ? numericId : null
  const repository = useRepository(projectId)
  const connected = !!repository.data?.connected
  const ready = !!repository.data?.ready
  const canAsk = connected && ready
  const blockedReason = repository.isError
    ? 'Status repository tidak dapat dimuat. Muat ulang halaman.'
    : !repository.data
      ? ''
      : !connected
        ? 'Freelancer belum menghubungkan repository. Pengamat Klien aktif setelah repository terhubung.'
        : !ready
          ? repository.data.customer_consent
            ? 'Menunggu persetujuan freelancer untuk analisis repository.'
            : 'Centang persetujuan analisis repository di panel Repository proyek.'
          : ''

  async function ask(value: string) {
    if (pending || !canAsk) return
    setPending(true)
    setErrorMsg('')
    try {
      await onAskObserver(value)
      setQuestion('')
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Analisis progres gagal. Coba lagi.')
    } finally {
      setPending(false)
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const clean = question.trim()
    if (!clean) {
      setErrorMsg('Tuliskan pertanyaan terlebih dahulu.')
      return
    }
    void ask(clean)
  }

  return (
    <div className="tbc-split">
      <section className="tbc-ledger" aria-labelledby="observer-qa-heading">
        <div className="tbc-surface-head">
          <div>
            <h2 id="observer-qa-heading">Tanya progres proyek</h2>
            <p>Agen menggunakan checkpoint repository dan catatan proyek. Periksa kembali rujukannya.</p>
          </div>
          <span className="tbc-status tbc-status-info">Hanya baca</span>
        </div>

        <div className="tbc-surface-pad grid gap-4">
          <form className="grid gap-2.5" onSubmit={handleSubmit}>
            <label className="tbc-label" htmlFor="observer-question">
              Pertanyaan Anda
            </label>
            <div className="flex flex-wrap gap-2">
              <input
                id="observer-question"
                className="tbc-input flex-1 min-w-[200px]"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Contoh: Sudah sampai mana?"
                disabled={pending || !canAsk}
              />
              <button type="submit" className="tbc-btn tbc-btn-primary" disabled={pending || !canAsk}>
                {pending ? 'Memeriksa...' : 'Tanyakan'}
              </button>
            </div>
            {errorMsg && <p role="alert" className="tbc-notice-err">{errorMsg}</p>}
            {blockedReason && <p role={repository.isError ? 'alert' : 'status'} className="text-[13px] text-[#475569]">{blockedReason}</p>}
          </form>

          <div className="flex flex-wrap gap-2" aria-label="Pertanyaan cepat">
            {QUICK_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                className="tbc-btn tbc-btn-quiet"
                disabled={pending || !canAsk}
                onClick={() => void ask(q)}
              >
                {q}
              </button>
            ))}
          </div>
        </div>
        {pending && <p role="status" className="tbc-surface-pad">Memeriksa checkpoint dan catatan proyek...</p>}

        <div className="border-t border-[#e2e8f0]">
          {project.observerHistory.length === 0 ? (
            <div className="tbc-surface-pad text-[13px] text-[#475569]">
              Belum ada pertanyaan. Klik &ldquo;Sudah sampai mana?&rdquo; untuk melihat ringkasan dari checkpoint repository dan catatan progres.
            </div>
          ) : (
            project.observerHistory.map((entry) => (
              <article key={entry.id} className="tbc-row-divider gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <strong className="text-[13.5px] text-[#0f172a]">{entry.question}</strong>
                  <span className="text-[11.5px] text-[#475569]">{entry.timestamp}</span>
                </div>
                <MarkdownAnswer text={entry.answer} />
                {entry.citations.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11.5px] text-[#475569]">Rujukan:</span>
                    {entry.citations.map((cite) => (
                      <span key={cite} className="tbc-status tbc-status-muted tbc-citation">
                        {cite}
                      </span>
                    ))}
                  </div>
                )}
              </article>
            ))
          )}
        </div>
      </section>

      <section className="tbc-surface" aria-labelledby="observer-log-heading">
        <div className="tbc-surface-head">
          <div>
            <h2 id="observer-log-heading">Catatan progres terbaru</h2>
            <p>Ringkasan bahasa awam dari freelancer.</p>
          </div>
          <span className="tbc-status tbc-status-muted">{project.progressUpdates.length} catatan</span>
        </div>

        {projectId !== null && <RepositoryPanel projectId={projectId} editable={false} />}

        {project.progressUpdates.length === 0 ? (
          <div className="tbc-surface-pad text-[13px] text-[#475569]">
            Belum ada catatan progres yang dipublikasikan freelancer.
          </div>
        ) : (
          <ol className="tbc-timeline">
            {project.progressUpdates.map((item) => (
              <li key={item.id}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <strong className="text-[13.5px] text-[#0f172a]">{item.title}</strong>
                  <span className="tbc-status tbc-status-ok">{item.milestoneRef}</span>
                </div>
                <span className="text-[#334155]">{item.plainSummary}</span>
                <span className="text-[11.5px] text-[#475569]">{item.createdAt}</span>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  )
}
