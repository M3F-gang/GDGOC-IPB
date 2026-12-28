import { useState, type FormEvent } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useRepository } from '../../lib/repositoryApi'

export default function RepositoryPanel({ projectId, editable }: { projectId: number; editable: boolean }) {
  const client = useQueryClient()
  const [url, setUrl] = useState('')
  const key = ['api', 'repository', projectId]
  const repository = useRepository(projectId)
  const connect = useMutation({
    mutationFn: async () => {
      const response = await fetch(`/api/projects/${projectId}/repository`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url }),
      })
      if (!response.ok) {
        const data = await response.json().catch(() => null)
        throw new Error(data?.error || 'Repository tidak dapat dihubungkan.')
      }
    },
    onSuccess: () => client.invalidateQueries({ queryKey: key }),
  })
  const consent = useMutation({
    mutationFn: async (accepted: boolean) => {
      const response = await fetch(`/api/projects/${projectId}/repository/ai-consent`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ accepted }) })
      if (!response.ok) throw new Error('Persetujuan tidak dapat disimpan.')
    },
    onSuccess: () => client.invalidateQueries({ queryKey: key }),
  })
  const retry = useMutation({
    mutationFn: async (id: number) => {
      const response = await fetch(`/api/projects/${projectId}/repository/checkpoints/${id}/retry`, { method: 'POST' })
      if (!response.ok) { const data = await response.json().catch(() => null); throw new Error(data?.error || 'Pemeriksaan gagal.') }
    },
    onSuccess: () => client.invalidateQueries({ queryKey: key }),
  })
  function submit(event: FormEvent) { event.preventDefault(); connect.mutate() }
  return (
    <section className="tbc-surface mt-4" aria-label="Repository proyek">
      <div className="tbc-surface-pad grid gap-2">
        <h3 className="font-bold">Repository proyek</h3>
        {repository.isPending && <p role="status">Memuat repository...</p>}
        {repository.error && <p role="alert">{repository.error.message}</p>}
        {repository.data?.connected ? (
          <>
            <a className="text-[#07588d] underline" href={`https://${repository.data.host}/${repository.data.path}`} target="_blank" rel="noreferrer">
              {repository.data.host}/{repository.data.path}
            </a>
            <p>Branch default: {repository.data.branch}</p>
            <label className="flex items-start gap-2">
              <input type="checkbox" checked={consent.isPending ? consent.variables : !!repository.data.consent} disabled={consent.isPending} onChange={e => consent.mutate(e.target.checked)} />
              <span>Saya setuju seluruh berkas repository publik dan catatan proyek dikirim ke Gemini untuk menjawab pertanyaan progres.</span>
            </label>
            {consent.error && <p role="alert">{consent.error.message}</p>}
            <p className="text-sm text-slate-600">
              Persetujuan analisis: pelanggan {repository.data.customer_consent ? 'sudah' : 'belum'}, freelancer {repository.data.freelancer_consent ? 'sudah' : 'belum'}.
            </p>
            <ol className="grid gap-2">
              {repository.data.checkpoints.map(item => (
                <li key={item.id} className="border-t border-slate-200 pt-2">
                  <strong>{item.milestone_id ? `Milestone #${item.milestone_id}` : 'Checkpoint awal'}</strong>
                  <div>Commit <code>{item.commit ? item.commit.slice(0, 12) : 'belum tersedia'}</code></div>
                  {item.previous && <div>Mulai dari <code>{item.previous.slice(0, 12)}</code></div>}
                  {item.state === 'failed' && <div role="alert">{item.error}{editable && <button type="button" className="tbc-btn tbc-btn-secondary" disabled={retry.isPending} onClick={() => retry.mutate(item.id)}>Coba ulang</button>}</div>}
                  {item.changes && <><div>{item.changes.files.length} file berubah{item.changes.truncated ? ' · data terbatas' : ''}</div><ul>{item.changes.files.map(file => <li key={file.path}>{file.path} · {file.status}</li>)}</ul></>}
                  <time>{item.created_at}</time>
                </li>
              ))}
            </ol>
            {repository.data.files && repository.data.files.length > 0 && (
              <details className="border-t border-slate-200 pt-2">
                <summary>Seluruh berkas repository ({repository.data.file_count ?? repository.data.files.length})</summary>
                {repository.data.repository_truncated && <p className="text-sm text-slate-600">Daftar berkas dibatasi karena repository sangat besar.</p>}
                <ul>
                  {repository.data.files.map(file => (
                    <li key={file.path}>
                      {file.path}
                      {file.size ? ` · ${file.size} B` : ''}
                      {file.binary ? ' · biner' : ''}
                      {file.truncated ? ' · terpotong' : ''}
                    </li>
                  ))}
                </ul>
              </details>
            )}
            {retry.error && <p role="alert">{retry.error.message}</p>}
          </>
        ) : editable && repository.data && (
          <form className="grid gap-2" onSubmit={submit}>
            <label htmlFor="repository-url">URL repository publik</label>
            <input id="repository-url" className="tbc-input" type="url" required value={url} onChange={e => setUrl(e.target.value)} placeholder="https://github.com/tim/proyek" />
            <button className="tbc-btn tbc-btn-primary" disabled={connect.isPending}>{connect.isPending ? 'Memeriksa...' : 'Hubungkan repository'}</button>
            {connect.error && <p role="alert">{connect.error.message}</p>}
          </form>
        )}
        {!editable && repository.data && !repository.data.connected && <p>Freelancer belum menghubungkan repository.</p>}
        <p className="text-sm text-slate-600">Checkpoint mencatat commit, perubahan, dan seluruh berkas repository. Hasil AI perlu ditinjau bersama bukti lainnya.</p>
      </div>
    </section>
  )
}
