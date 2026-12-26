import { AlertTriangle } from 'lucide-react'
import { BENCHMARK_CARDS } from '@/data/admin-mock'

export function BenchmarkTab() {
  return (
    <div className="tb-fade-in space-y-5">
      <div>
        <h1 className="text-[20px] font-bold tracking-tight text-[#0B2545]">
          Rencana Uji
        </h1>
        <p className="mt-1 text-[13px] text-[#4B6584]">
          Daftar metrik evaluasi yang akan diukur sebelum klaim hasil dipublikasikan.
        </p>
      </div>

      <div
        role="alert"
        className="flex items-center gap-2.5 rounded-lg border border-[#FCD34D] bg-[#FFFBEB] px-4 py-2.5 text-[12px] font-medium text-[#9A470A]"
      >
        <AlertTriangle className="size-4 shrink-0 text-[#D97706]" aria-hidden="true" />
        <p>
          Rencana uji awal: hasil belum tersedia dan belum boleh dianggap capaian akhir.
        </p>
      </div>

      <section aria-label="Daftar rencana pengujian" className="grid gap-4 sm:grid-cols-2">
        {BENCHMARK_CARDS.map((card) => (
          <article key={card.id} className="tb-admin-card p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[14px] font-bold text-[#0B2545]">{card.title}</h2>
              <span className="rounded-full border border-[#FCD34D] bg-[#FFFBEB] px-2 py-0.5 text-[10px] font-semibold text-[#9A470A]">
                Menunggu Data
              </span>
            </div>

            <p className="font-mono-tb mt-3 text-[20px] font-bold text-[#0B2545]">
              {card.metricLabel}
            </p>

            {card.progress && (
              <div
                role="progressbar"
                aria-label={card.title}
                aria-valuemin={0}
                aria-valuemax={card.progress.total}
                aria-valuenow={card.progress.current}
                className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#E8F1F5]"
              >
                <div
                  className="h-full bg-[#0096B4]"
                  style={{
                    width: `${(card.progress.current / card.progress.total) * 100}%`,
                  }}
                />
              </div>
            )}

            <p className="mt-2.5 text-[12px] text-[#4B6584]">{card.detail}</p>
          </article>
        ))}
      </section>
    </div>
  )
}
