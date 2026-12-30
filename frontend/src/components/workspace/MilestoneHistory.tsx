import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'

type History = {
  evidence: { id: number; user_id: number | null; url: string; note: string; created_at: string | null }[]
  revisions: { id: number; requested_by: number; note: string; created_at: string }[]
}
export default function MilestoneHistory({ projectId, milestoneId }: { projectId: number; milestoneId: number }) {
  const [open, setOpen] = useState(false)
  const history = useQuery({
    queryKey: ['api', 'milestone-history', projectId, milestoneId],
    enabled: open,
    queryFn: async ({ signal }) => {
      const response = await fetch(`/api/projects/${projectId}/milestones/${milestoneId}/history`, { signal })
      if (!response.ok) throw new Error('Riwayat tidak dapat dimuat.')
      return response.json() as Promise<History>
    },
  })
  return <details onToggle={event => setOpen(event.currentTarget.open)} className="mt-2">
    <summary className="cursor-pointer font-semibold">Riwayat bukti dan revisi</summary>
    {history.isPending && open && <p role="status">Memuat riwayat...</p>}
    {history.error && <p role="alert">{history.error.message}</p>}
    {history.data && <>
      {history.data.evidence.length === 0 && history.data.revisions.length === 0 && <p>Belum ada riwayat.</p>}
      <ul>{history.data.evidence.map(item => <li key={item.id}>
        Bukti · {item.created_at ?? 'Tanggal tidak tersedia'} · <a className="text-[#07588d] underline break-all" href={item.url} target="_blank" rel="noreferrer">{item.url}</a> {item.note}
      </li>)}</ul>
      <ul>{history.data.revisions.map(item => <li key={item.id}>Revisi · {item.created_at} · {item.note}</li>)}</ul>
    </>}
  </details>
}
