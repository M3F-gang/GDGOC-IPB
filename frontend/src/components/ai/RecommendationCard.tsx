import type { Agreement, Recommendation } from '../../types/analysis'

const rupiah = (n: number) => 'Rp' + n.toLocaleString('id-ID')

export function RecommendationCard({ result, agreement }: { result: Recommendation; agreement?: Agreement }) {
  return (
    <section aria-label="Rekomendasi AI" className="min-w-0 rounded-lg border border-sky-200 bg-white p-3 text-left text-sm text-slate-900">
      <strong>Analisis permintaan · {result.agreement_version}</strong>
      <ul className="my-2 divide-y divide-slate-200">
        {result.items.map(item => {
          const clause = agreement?.clauses.find(c => c.code === item.clause_ref)
          const tone = item.classification === 'Revisi' ? 'text-teal-800'
            : item.classification === 'Pekerjaan Tambahan' ? 'text-amber-800' : 'text-slate-600'
          return (
            <li key={item.request} className="py-2 [overflow-wrap:anywhere]">
              <span className={`text-xs font-bold ${tone}`}>{item.classification}</span>
              <div className="flex flex-wrap justify-between gap-x-3">
                <span>{item.request}</span>
                {item.price_idr !== null && <strong>{rupiah(item.price_idr)}</strong>}
              </div>
              <details className="mt-1 text-sm text-slate-700">
                <summary className="cursor-pointer py-1 font-semibold text-[#07588d]">
                  Lihat alasan{item.clause_ref && ` · ${item.clause_ref}`}
                </summary>
                <div>{item.reason}</div>
                {clause && <blockquote className="mt-1 border-l-2 border-sky-300 pl-2">{clause.detail}</blockquote>}
              </details>
            </li>
          )
        })}
      </ul>
      <div className="flex flex-wrap justify-between gap-x-3 border-t border-slate-200 pt-2 font-bold">
        <span>Total tambahan</span><span>{rupiah(result.total_additional_idr)}</span>
      </div>
      <span className="text-xs text-slate-600">Menunggu tinjauan · Nilai proyek belum berubah.</span>
    </section>
  )
}
