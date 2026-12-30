import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

type Dispute = { id: number; project_name: string; milestone_title: string; state: string; reason: string; assigned_admin: number | null; decision: string }
import EscrowActions, { type Escrow } from '../workspace/EscrowActions'
import { ReviewPanel } from '../workspace/ReviewPanel'
type Detail = { escrow?: Escrow; evidence: { id: number; url: string; note: string }[]; revisions: { id: number; note: string }[]; agreements: { id: number; version: number; state: string; snapshot: unknown }[]; events: { id: number; action: string; note: string }[] }

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init)
  if (!res.ok) {
    const body = await res.json().catch(() => ({})) as { error?: string; message?: string }
    throw new Error(body.error || body.message || `Permintaan gagal (${res.status}).`)
  }
  return res.status === 204 ? undefined as T : res.json() as Promise<T>
}

export function LiveDisputes() {
  const [selected, setSelected] = useState<number | null>(null)
  const [decision, setDecision] = useState('')
  const [outcome, setOutcome] = useState('review')
  const client = useQueryClient()
  const disputes = useQuery({ queryKey: ['admin-disputes'], queryFn: () => request<Dispute[]>('/api/admin/disputes'), refetchInterval: 10000 })
  const me = useQuery({ queryKey: ['admin-me'], queryFn: () => request<{ id: number }>('/api/admin/me') })
  const detail = useQuery({ queryKey: ['admin-dispute', selected], queryFn: () => request<Detail>(`/api/admin/disputes/${selected}`), enabled: selected !== null })
  const mutation = useMutation({
    mutationFn: ({ action, body }: { action: 'claim' | 'resolve'; body?: unknown }) => request<void>(`/api/admin/disputes/${selected}/${action}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) }),
    onSuccess: () => { setDecision(''); void client.invalidateQueries({ queryKey: ['admin-disputes'] }); void client.invalidateQueries({ queryKey: ['admin-dispute', selected] }) },
  })
  const current = disputes.data?.find(item => item.id === selected)
  return <section className="mb-8 rounded-xl border border-slate-200 bg-white p-5 text-slate-900">
    <h1 className="text-xl font-bold">Sengketa proyek</h1>
    <p className="mt-1 text-sm text-slate-600">Tinjau bukti dan catat keputusan. Pendanaan tetap berupa simulasi.</p>
    {disputes.isPending && <p>Memuat sengketa...</p>}
    {disputes.error && <p role="alert">{disputes.error.message}</p>}
    {disputes.data?.length === 0 && <p className="mt-4">Belum ada sengketa.</p>}
    <div className="mt-4 grid gap-4 md:grid-cols-2">
      <div className="space-y-2">{disputes.data?.map(item => <button type="button" key={item.id} onClick={() => { setSelected(item.id);setDecision('');setOutcome('review');mutation.reset() }} className={`w-full rounded-lg border p-3 text-left ${selected === item.id ? 'border-blue-600 bg-blue-50' : 'border-slate-200'}`}>
        <strong>#{item.id} · {item.project_name}</strong><span className="block text-sm">{item.milestone_title} · {item.state}</span>
      </button>)}</div>
      {current && <div className="min-w-0 rounded-lg border border-slate-200 p-4">
        <h2 className="font-bold">{current.milestone_title}</h2><p className="mt-2 whitespace-pre-wrap">{current.reason}</p>
        {detail.isPending && <p>Memuat bukti...</p>}{detail.error && <p role="alert">{detail.error.message}</p>}
        {detail.data && <div className="mt-3 space-y-3 text-sm">
          <div><h3 className="font-semibold">Bukti progres</h3>{detail.data.evidence.length === 0 && <p>Belum ada bukti.</p>}{detail.data.evidence.map(e => <p key={e.id} className="break-all"><a className="text-blue-700 underline" href={e.url} target="_blank" rel="noreferrer">{e.url}</a> {e.note}</p>)}</div>
          <div><h3 className="font-semibold">Riwayat revisi</h3>{detail.data.revisions.length === 0 ? <p>Belum ada revisi.</p> : detail.data.revisions.map(r => <p key={r.id}>{r.note}</p>)}</div>
          <details><summary className="cursor-pointer font-semibold">Versi kesepakatan ({detail.data.agreements.length})</summary>{detail.data.agreements.map(a => <details key={a.id}><summary>Versi {a.version} · {a.state}</summary><pre className="overflow-auto whitespace-pre-wrap break-words">{JSON.stringify(a.snapshot, null, 2)}</pre></details>)}</details>
          <details><summary className="cursor-pointer font-semibold">Riwayat penanganan</summary>{detail.data.events.map(e => <p key={e.id}>{e.action} {e.note}</p>)}</details>
        </div>}
        {current.state === 'open' && <button type="button" className="mt-4 rounded bg-blue-700 px-4 py-2 text-white" disabled={mutation.isPending} onClick={() => mutation.mutate({ action: 'claim' })}>Ambil sengketa</button>}
        {current.state === 'in_review' && current.assigned_admin === me.data?.id && <ReviewPanel admin path={'/api/admin/disputes/'+current.id}/>}
        {current.assigned_admin === me.data?.id && detail.data?.escrow?.state==='disputed' && <EscrowActions key={current.id} path={'/api/admin/disputes/'+current.id} status={current.state} dispute={detail.data.escrow}/>}
        {current.state==='in_review' && current.assigned_admin===me.data?.id && detail.data && !detail.data.escrow?.state && <form className="mt-4 space-y-3" onSubmit={event => { event.preventDefault(); mutation.mutate({ action: 'resolve', body: { decision, outcome } }) }}>
          <label className="block font-semibold" htmlFor="dispute-decision">Keputusan</label><textarea id="dispute-decision" required maxLength={1000} value={decision} onChange={event => setDecision(event.target.value)} className="w-full rounded border border-slate-300 p-2" />
          <label className="block" htmlFor="dispute-outcome">Tindak lanjut</label><select id="dispute-outcome" value={outcome} onChange={event => setOutcome(event.target.value)} className="w-full rounded border border-slate-300 p-2"><option value="review">Kembalikan untuk tinjauan</option><option value="revision">Minta revisi</option></select>
          <button className="rounded bg-blue-700 px-4 py-2 text-white" disabled={mutation.isPending}>Simpan keputusan</button>
        </form>}
        {current.state === 'in_review' && me.data && current.assigned_admin !== me.data.id && <p className="mt-3">Sedang ditangani admin lain.</p>}
        {current.state === 'resolved' && <p className="mt-3"><strong>Keputusan:</strong> {current.decision}</p>}
        {mutation.error && <p role="alert" className="mt-2 text-red-700">{mutation.error.message}</p>}
      </div>}
    </div>
  </section>
}
