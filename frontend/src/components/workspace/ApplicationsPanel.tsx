import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

type Application = { project_id: number; name: string; state: string }

export default function ApplicationsPanel() {
  const client = useQueryClient()
  const applications = useQuery({
    queryKey: ['api', 'my-applications'],
    queryFn: async () => {
      const response = await fetch('/api/applications')
      if (!response.ok) throw new Error('Lamaran dan undangan tidak dapat dimuat.')
      return response.json() as Promise<Application[]>
    },
    refetchInterval: 5000,
  })
  const accept = useMutation({
    mutationFn: async (id: number) => {
      const response = await fetch(`/api/applications/${id}/accept`, { method: 'POST' })
      if (!response.ok) throw new Error('Undangan tidak dapat diterima.')
    },
    onSuccess: () => client.invalidateQueries({ queryKey: ['api', 'my-applications'] }),
  })
  if (applications.isPending) return <p role="status">Memuat lamaran dan undangan...</p>
  return <section className="tbc-surface mb-4" aria-label="Lamaran dan undangan">
    <div className="tbc-surface-pad grid gap-2">
      <h2 className="font-bold">Lamaran dan undangan</h2>
      {applications.error && <p role="alert">{applications.error.message}</p>}
      {accept.error && <p role="alert">{accept.error.message}</p>}
      {!applications.error && applications.data?.length === 0 && <p>Belum ada lamaran atau undangan.</p>}
      {applications.data?.map(item => <div className="flex flex-wrap items-center gap-2" key={item.project_id}>
        <span>{item.name} · {item.state === 'invited' ? 'Undangan baru' : item.state === 'applied' ? 'Menunggu pilihan pelanggan' : item.state === 'accepted_invitation' ? 'Undangan diterima, menunggu pilihan pelanggan' : 'Dipilih pelanggan'}</span>
        {item.state === 'invited' && <button className="tbc-btn tbc-btn-secondary" type="button" disabled={accept.isPending} onClick={() => accept.mutate(item.project_id)}>Terima undangan</button>}
      </div>)}
    </div>
  </section>
}
