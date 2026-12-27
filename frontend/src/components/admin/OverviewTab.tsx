import { RealtimeTelemetryChart } from '@/components/admin/RealtimeTelemetryChart'
import { DAILY_TELEMETRY, STACK_HEALTH_ITEMS } from '@/data/admin-mock'
import { formatRupiah, isAiFlagActive } from '@/lib/admin-format'
import type { AiAnalysisItem } from '@/types/admin'

interface OverviewTabProps {
  analyses: AiAnalysisItem[]
  openDisputeCount: number
  totalEscrowHeldIdr: number
}

export function OverviewTab({
  analyses,
  openDisputeCount,
  totalEscrowHeldIdr,
}: OverviewTabProps) {
  const activeFlags = analyses.filter((item) => isAiFlagActive(item.status)).length
  const runningProjects = 4 - openDisputeCount

  const maxToolCalls = Math.max(...DAILY_TELEMETRY.map((point) => point.toolCallsCount), 1)
  const yCeiling = Math.ceil(maxToolCalls / 10) * 10

  const chartWidth = 600
  const chartHeight = 200
  const padLeft = 34
  const padRight = 14
  const padTop = 16
  const padBottom = 30
  const innerWidth = chartWidth - padLeft - padRight
  const innerHeight = chartHeight - padTop - padBottom
  const slotWidth = innerWidth / DAILY_TELEMETRY.length
  const barWidth = 16

  return (
    <div className="tb-fade-in space-y-6">
      <div>
        <h1 className="text-[20px] font-bold tracking-tight text-[#0B2545]">Ringkasan</h1>
        <p className="mt-1 text-[13px] text-[#4B6584]">
          Gambaran singkat aktivitas TrustBridge pada mode simulasi.
        </p>
      </div>

      <section aria-label="Ringkasan angka utama" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <article className="tb-admin-card p-5">
          <p className="text-[12px] font-medium text-[#4B6584]">Proyek Aktif</p>
          <p className="font-mono-tb mt-2 text-[24px] font-bold text-[#0B2545]">4</p>
          <p className="mt-1 text-[12px] text-[#4B6584]">
            {runningProjects} berjalan • {openDisputeCount} beda pendapat
          </p>
        </article>

        <article className="tb-admin-card p-5">
          <p className="text-[12px] font-medium text-[#4B6584]">Dana Ditahan (Simulasi)</p>
          <p className="font-mono-tb mt-2 text-[24px] font-bold text-[#0B2545]">
            {formatRupiah(totalEscrowHeldIdr)}
          </p>
          <p className="mt-1 text-[12px] text-[#4B6584]">Bukan dana riil</p>
        </article>

        <article className="tb-admin-card p-5">
          <p className="text-[12px] font-medium text-[#4B6584]">Perlu Tinjauan AI</p>
          <p className="font-mono-tb mt-2 text-[24px] font-bold text-[#0B2545]">
            {activeFlags}
          </p>
          <p className="mt-1 text-[12px] text-[#4B6584]">
            {activeFlags > 0 ? 'Menunggu pemeriksaan operator' : 'Semua sudah ditinjau'}
          </p>
        </article>

        <article className="tb-admin-card p-5">
          <p className="text-[12px] font-medium text-[#4B6584]">Akses Ditolak</p>
          <p className="font-mono-tb mt-2 text-[24px] font-bold text-[#0B2545]">2</p>
          <p className="mt-1 text-[12px] text-[#4B6584]">0 lolos tanpa izin</p>
        </article>
      </section>

      <RealtimeTelemetryChart />

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <section aria-labelledby="chart-title" className="tb-admin-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="chart-title" className="text-[14px] font-bold text-[#0B2545]">
              Aktivitas AI (7 Hari)
            </h2>
            <div className="flex items-center gap-3 text-[11px] text-[#4B6584]">
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2 rounded-sm bg-[#134074]" aria-hidden="true" />
                Analisis
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2 rounded-sm bg-[#0096B4]" aria-hidden="true" />
                Tool calls
              </span>
            </div>
          </div>

          <div className="mt-4 w-full overflow-x-auto">
            <svg
              role="img"
              aria-label="Grafik simulasi aktivitas AI 7 hari terakhir"
              viewBox={`0 0 ${chartWidth} ${chartHeight}`}
              className="h-auto w-full min-w-[420px]"
            >
              {[0, 10, 20, 30].map((tick) => {
                if (tick > yCeiling) return null
                const y = padTop + innerHeight - (tick / yCeiling) * innerHeight
                return (
                  <g key={tick}>
                    <line
                      x1={padLeft}
                      y1={y}
                      x2={chartWidth - padRight}
                      y2={y}
                      stroke="#E6F0F4"
                      strokeWidth="1"
                    />
                    <text
                      x={padLeft - 8}
                      y={y + 4}
                      textAnchor="end"
                      fontSize="10"
                      fill="#627D98"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {tick}
                    </text>
                  </g>
                )
              })}

              {DAILY_TELEMETRY.map((point, index) => {
                const centerX = padLeft + index * slotWidth + slotWidth / 2
                const analysisHeight = (point.analysesCount / yCeiling) * innerHeight
                const toolsHeight = (point.toolCallsCount / yCeiling) * innerHeight

                return (
                  <g key={point.dayLabel}>
                    <title>
                      {point.dayLabel}: {point.analysesCount} analisis, {point.toolCallsCount} tool calls (Data Simulasi)
                    </title>
                    <rect
                      x={centerX - barWidth - 2}
                      y={padTop + innerHeight - analysisHeight}
                      width={barWidth}
                      height={Math.max(analysisHeight, 2)}
                      rx="3"
                      fill="#134074"
                    />
                    <rect
                      x={centerX + 2}
                      y={padTop + innerHeight - toolsHeight}
                      width={barWidth}
                      height={Math.max(toolsHeight, 2)}
                      rx="3"
                      fill="#0096B4"
                    />
                    <text
                      x={centerX}
                      y={chartHeight - 10}
                      textAnchor="middle"
                      fontSize="11"
                      fontWeight="500"
                      fill="#4B6584"
                    >
                      {point.dayLabel}
                    </text>
                  </g>
                )
              })}
            </svg>
          </div>
        </section>

        <section aria-labelledby="stack-title" className="tb-admin-card p-5">
          <h2 id="stack-title" className="text-[14px] font-bold text-[#0B2545]">
            Status Layanan (Ilustratif)
          </h2>
          <ul className="mt-4 divide-y divide-[#EAF2F6]">
            {STACK_HEALTH_ITEMS.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <div className="flex items-center gap-2.5">
                  <span
                    className={`size-2 rounded-full ${
                      item.statusTone === 'healthy' ? 'bg-[#10B981]' : 'bg-[#D97706]'
                    }`}
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-[13px] font-semibold text-[#0B2545]">{item.component}</p>
                    <p className="text-[11px] text-[#4B6584]">{item.statusLabel}</p>
                  </div>
                </div>
                <span className="font-mono-tb text-[12px] text-[#4B6584]">{item.latencyLabel}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section aria-label="Hipotesis model bisnis" className="tb-admin-card flex flex-wrap items-center justify-between gap-3 px-5 py-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-[13px] font-bold text-[#0B2545]">Rencana Model Bisnis</span>
          <span className="rounded-full border border-[#FCD34D] bg-[#FFFBEB] px-2.5 py-0.5 text-[11px] font-semibold text-[#9A470A]">
            Hipotesis, belum divalidasi
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-[13px] text-[#4B6584]">
          <span>
            Biaya proyek: <strong className="font-mono-tb text-[#0B2545]">3%</strong> (contoh Rp60.000 / Rp2.000.000)
          </span>
          <span aria-hidden="true" className="hidden text-[#CBDCE5] sm:inline">•</span>
          <span>
            Langganan: <strong className="font-mono-tb text-[#0B2545]">Rp49.000 / bulan</strong>
          </span>
        </div>
      </section>
    </div>
  )
}
