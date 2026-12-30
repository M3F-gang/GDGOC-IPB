import { useQuery } from '@tanstack/react-query'

type Item = { id: number; label: string; price: number; selected: boolean }
type History = {
  decisions: { version: number; freelancer_id: number; status: string; total: number; decided_at: string; items: Item[] }[]
  legacy_status: string
  legacy_items: Item[]
}

export default function OfferHistory({ projectId }: { projectId: number }) {
  const history = useQuery({
    queryKey: ['api', 'offer-history', projectId],
    queryFn: async ({ signal }) => {
      const response = await fetch(`/api/projects/${projectId}/offers/history`, { signal })
      if (!response.ok) throw new Error('Riwayat penawaran tidak dapat dimuat.')
      return response.json() as Promise<History>
    },
    refetchInterval: 5000,
  })
  return <details className="mt-3">
    <summary className="cursor-pointer font-semibold">Riwayat penawaran tambahan</summary>
    {history.isPending && <p>Memuat riwayat...</p>}
    {history.error && <p role="alert">{history.error.message}</p>}
    {history.data && <>
      {history.data.decisions.length === 0 && history.data.legacy_items.length === 0 && <p>Belum ada penawaran yang diputuskan.</p>}
      {history.data.decisions.map(offer => <article key={offer.version} className="border-t border-slate-200 py-2">
        <strong>Versi {offer.version} · {offer.status}</strong>
        <p>Freelancer #{offer.freelancer_id} · Rp{offer.total.toLocaleString('id-ID')} · {offer.decided_at}</p>
        <ul>{offer.items.map(item => <li key={item.id}>{item.label} · Rp{item.price.toLocaleString('id-ID')} · {item.selected ? 'Dipilih' : 'Tidak dipilih'}</li>)}</ul>
      </article>)}
      {history.data.legacy_items.length > 0 && <article className="border-t border-slate-200 py-2">
        <strong>Penawaran sebelum sistem versi</strong>
        <p>Status terakhir yang tercatat: {history.data.legacy_status}. Item lama perlu ditinjau ulang karena versi dan keputusan tiap item tidak tersedia.</p>
        <ul>{history.data.legacy_items.map(item => <li key={item.id}>{item.label} · Rp{item.price.toLocaleString('id-ID')}</li>)}</ul>
      </article>}
    </>}
  </details>
}
