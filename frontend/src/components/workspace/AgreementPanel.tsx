import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import OfferHistory from './OfferHistory'

type Person = { id: number; name: string; role: string; owner: boolean }
type Application = { id: number; name: string; state: string }
type Milestone = { id: number; title: string; deliverable: string; criteria: string; amount: number; freelancer_id: number }
type Agreement = { id: number; version: number; state: string; signatures: { user_id: number; signed_at: string }[]; snapshot: { name: string; scope: string; budget: number; approved_addon_value: number; deadline: string; revision_quota: number; clauses: { id: number; code: string; title: string; detail: string }[]; milestones: Milestone[] } }

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init)
  if (!response.ok) {
    const data = await response.json().catch(() => null)
    throw new Error(data?.error || 'Permintaan tidak dapat diproses.')
  }
  return response.status === 204 ? undefined as T : response.json()
}

export default function AgreementPanel({ projectId, userId, milestones }: { projectId: number; userId: number; milestones: { id: number; title: string }[] }) {
  const [selected, setSelected] = useState<Record<number, string>>({})
  const cache = useQueryClient()
  const base = `/api/projects/${projectId}`
  const versions = useQuery({ queryKey: ['api', 'agreement-versions', projectId], queryFn: () => api<Agreement[]>(base + '/agreement-versions'), refetchInterval: 5000 })
  const people = useQuery({ queryKey: ['api', 'participants', projectId], queryFn: () => api<Person[]>(base + '/participants'), refetchInterval: 5000 })
  const owner = people.data?.some(person => person.id === userId && person.owner)
  const applications = useQuery({ queryKey: ['api', 'applications', projectId], enabled: !!owner, queryFn: () => api<Application[]>(base + '/applications'), refetchInterval: 5000 })
  const freelancers = people.data?.filter(person => person.role === 'Freelancer') ?? []
  const mutate = useMutation({
    mutationFn: ({ path, method, body }: { path: string; method: string; body?: object }) => api(base + path, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body ?? {}) }),
    onSuccess: async () => {
      await Promise.all([
        cache.invalidateQueries({ queryKey: ['api', 'agreement-versions', projectId] }),
        cache.invalidateQueries({ queryKey: ['api', 'participants', projectId] }),
        cache.invalidateQueries({ queryKey: ['api', 'applications', projectId] }),
      ])
    },
  })
  const current = versions.data?.[0]
  return (
    <section className="tbc-surface mt-4" aria-label="Persetujuan kesepakatan">
      <div className="tbc-surface-pad grid gap-3">
        <h3 className="font-bold">Persetujuan kesepakatan</h3>
        {(versions.isPending || people.isPending) && <p role="status">Memuat kesepakatan...</p>}
        {(versions.error || people.error) && <p role="alert">Kesepakatan tidak dapat dimuat.</p>}
        {owner && <>
          {applications.data?.map(application => <div key={application.id} className="flex flex-wrap items-center gap-2">
            <span>{application.name} · {application.state === 'applied' ? 'Melamar' : application.state === 'invited' ? 'Menunggu tanggapan undangan' : application.state === 'accepted_invitation' ? 'Menerima undangan' : 'Terpilih'}</span>
            {(application.state === 'applied' || application.state === 'accepted_invitation') && <button type="button" className="tbc-btn tbc-btn-secondary" disabled={mutate.isPending} onClick={() => mutate.mutate({ path: `/applications/${application.id}/select`, method: 'POST' })}>Pilih freelancer</button>}
          </div>)}
          {applications.error && <p role="alert">Lamaran tidak dapat dimuat.</p>}
          <p>Tentukan satu freelancer penanggung jawab untuk setiap milestone sebelum membuat versi kesepakatan.</p>
          {milestones.map(m => <div key={m.id} className="flex flex-wrap items-end gap-2">
            <label className="grid gap-1" htmlFor={`assignee-${m.id}`}>{m.title}
              <select id={`assignee-${m.id}`} className="tbc-input" value={selected[m.id] ?? ''} onChange={e => setSelected(previous => ({ ...previous, [m.id]: e.target.value }))}>
                <option value="">Pilih freelancer</option>
                {freelancers.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
              </select>
            </label>
            <button type="button" className="tbc-btn tbc-btn-secondary" disabled={!selected[m.id] || mutate.isPending} onClick={() => mutate.mutate({ path: `/milestones/${m.id}/assignee`, method: 'PUT', body: { freelancer_id: Number(selected[m.id]) } })}>Simpan penugasan</button>
          </div>)}
          <button type="button" className="tbc-btn tbc-btn-primary w-fit" disabled={mutate.isPending} onClick={() => mutate.mutate({ path: '/agreement-versions', method: 'POST' })}>Buat versi kesepakatan</button>
        </>}
        {mutate.error && <p role="alert">{mutate.error.message}</p>}
        {current ? <>
          <p>Versi {current.version} · {current.state === 'active' ? 'Disetujui semua pihak' : current.state === 'pending' ? 'Menunggu persetujuan' : 'Tidak berlaku'}</p>
          {current.state !== 'superseded' && <ul>{people.data?.filter(person => person.owner || current.snapshot.milestones.some(m => m.freelancer_id === person.id)).map(person => <li key={person.id}>{person.name} · {current.signatures.some(signature => signature.user_id === person.id) ? 'Sudah menyetujui' : 'Menunggu persetujuan'}</li>)}</ul>}
          <details>
            <summary className="cursor-pointer font-semibold">Tinjau isi kesepakatan</summary>
            <p>{current.snapshot.name}</p>
            <p>{current.snapshot.scope}</p>
            <p>Kurs demo Rp16.000 per mUSDC. Anggaran Rp{current.snapshot.budget.toLocaleString('id-ID')} · Tambahan Rp{(current.snapshot.approved_addon_value ?? 0).toLocaleString('id-ID')} · Tenggat {current.snapshot.deadline} · Jatah revisi {current.snapshot.revision_quota}</p>
            {current.snapshot.clauses.map(clause => <p key={clause.id}><strong>{clause.code} {clause.title}</strong> {clause.detail}</p>)}
            {current.snapshot.milestones.map(m => <p key={m.id}><strong>{m.title}</strong> · {people.data?.find(person => person.id === m.freelancer_id)?.name ?? `Freelancer #${m.freelancer_id}`} · Rp{m.amount.toLocaleString('id-ID')}<br />{m.deliverable} {m.criteria}</p>)}
          </details>
          {current.state === 'pending' && !current.signatures.some(signature => signature.user_id === userId) && (owner || current.snapshot.milestones.some(m => m.freelancer_id === userId)) && <button type="button" className="tbc-btn tbc-btn-primary w-fit" disabled={mutate.isPending} onClick={() => mutate.mutate({ path: `/agreement-versions/${current.id}/accept`, method: 'POST' })}>Setujui versi {current.version}</button>}
        </> : versions.data && <p>Belum ada versi kesepakatan yang disetujui.</p>}
        <OfferHistory projectId={projectId} />
      </div>
    </section>
  )
}
