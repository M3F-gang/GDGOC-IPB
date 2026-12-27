import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { Pause, Play, Plus, Trash2 } from 'lucide-react'
import {
  REALTIME_LATENCY_THRESHOLD_SEC,
  createInitialRealtimeTelemetry,
  generateNextRealtimeTelemetryPoint,
} from '@/data/admin-mock'
import type {
  RealtimeTelemetryPoint,
  TelemetryIntervalMs,
  TelemetryMetricMode,
} from '@/types/admin'

interface RealtimeTelemetryChartProps {
  isLoading?: boolean
  errorMessage?: string | null
  onRetry?: () => void
}

const MAX_POINTS = 20
const DEFAULT_INTERVAL_MS: TelemetryIntervalMs = 2000

const INTERVAL_OPTIONS: Array<{ value: TelemetryIntervalMs; label: string }> = [
  { value: 1000, label: '1 dtk' },
  { value: 2000, label: '2 dtk' },
  { value: 5000, label: '5 dtk' },
]

interface ChartCoord {
  x: number
  y: number
}

function buildLinePath(coords: ChartCoord[]): string {
  if (coords.length === 0) return ''
  if (coords.length === 1) return `M ${coords[0].x} ${coords[0].y}`

  let path = `M ${coords[0].x.toFixed(2)} ${coords[0].y.toFixed(2)}`
  for (let i = 0; i < coords.length - 1; i += 1) {
    const current = coords[i]
    const next = coords[i + 1]
    const midX = (current.x + next.x) / 2
    path += ` C ${midX.toFixed(2)} ${current.y.toFixed(2)}, ${midX.toFixed(2)} ${next.y.toFixed(2)}, ${next.x.toFixed(2)} ${next.y.toFixed(2)}`
  }
  return path
}

function buildAreaPath(coords: ChartCoord[], baselineY: number): string {
  if (coords.length === 0) return ''
  if (coords.length === 1) {
    return `M ${coords[0].x.toFixed(2)} ${baselineY.toFixed(2)} L ${coords[0].x.toFixed(2)} ${coords[0].y.toFixed(2)} L ${coords[0].x.toFixed(2)} ${baselineY.toFixed(2)} Z`
  }

  const line = buildLinePath(coords)
  const last = coords[coords.length - 1]
  const first = coords[0]
  return `${line} L ${last.x.toFixed(2)} ${baselineY.toFixed(2)} L ${first.x.toFixed(2)} ${baselineY.toFixed(2)} Z`
}

function getInitialReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function formatDelta(current: number, previous: number | undefined, unit: string, decimals = 0): string {
  if (previous === undefined) return 'Sampel pertama'
  const diff = current - previous
  if (Math.abs(diff) < 0.05) return `Tetap (0 ${unit})`
  const sign = diff > 0 ? '+' : ''
  const formatted = decimals > 0 ? diff.toFixed(decimals) : String(Math.round(diff))
  return `${sign}${formatted} ${unit} vs sebelumnya`
}

export function RealtimeTelemetryChart({
  isLoading = false,
  errorMessage = null,
  onRetry,
}: RealtimeTelemetryChartProps) {
  const areaGradientId = useId()
  const latencyGradientId = useId()
  const titleId = useId()
  const intervalSelectId = useId()

  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(getInitialReducedMotion)
  const [points, setPoints] = useState<RealtimeTelemetryPoint[]>(() =>
    createInitialRealtimeTelemetry(16, DEFAULT_INTERVAL_MS),
  )
  const [metricMode, setMetricMode] = useState<TelemetryMetricMode>('activity')
  const [intervalMs, setIntervalMs] = useState<TelemetryIntervalMs>(DEFAULT_INTERVAL_MS)
  const [isPaused, setIsPaused] = useState<boolean>(getInitialReducedMotion)
  const [inspectedIndex, setInspectedIndex] = useState<number | null>(null)
  const [containerWidth, setContainerWidth] = useState<number>(640)

  const seqRef = useRef<number>(16)
  const containerRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    const handleChange = (event: MediaQueryListEvent) => {
      setPrefersReducedMotion(event.matches)
      if (event.matches) setIsPaused(true)
    }
    mediaQuery.addEventListener('change', handleChange)
    return () => mediaQuery.removeEventListener('change', handleChange)
  }, [])

  useEffect(() => {
    const node = containerRef.current
    if (!node) return

    const updateWidth = () => {
      const nextWidth = Math.max(260, Math.floor(node.getBoundingClientRect().width))
      setContainerWidth(nextWidth)
    }

    updateWidth()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(updateWidth)
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  const appendSample = useCallback(() => {
    seqRef.current += 1
    const nextSeq = seqRef.current
    setPoints((prev) => {
      const nextPoint = generateNextRealtimeTelemetryPoint(prev[prev.length - 1], nextSeq)
      return [...prev, nextPoint].slice(-MAX_POINTS)
    })
  }, [])

  useEffect(() => {
    if (isLoading || errorMessage || isPaused || points.length === 0) return
    const timer = window.setInterval(appendSample, intervalMs)
    return () => window.clearInterval(timer)
  }, [appendSample, errorMessage, intervalMs, isLoading, isPaused, points.length])

  const handleClear = useCallback(() => {
    setPoints([])
    setInspectedIndex(null)
    setIsPaused(true)
  }, [])

  const handleStartStream = useCallback(() => {
    if (points.length === 0) {
      const seeded = createInitialRealtimeTelemetry(16, intervalMs)
      seqRef.current = seeded[seeded.length - 1]?.id ?? 0
      setPoints(seeded)
      setInspectedIndex(null)
    }
    setIsPaused(false)
  }, [intervalMs, points.length])

  const handleTogglePause = useCallback(() => {
    if (points.length === 0) {
      handleStartStream()
      return
    }
    setIsPaused((prev) => !prev)
  }, [handleStartStream, points.length])

  const activeIndex = useMemo(() => {
    if (points.length === 0) return -1
    if (inspectedIndex === null) return points.length - 1
    return Math.min(Math.max(0, inspectedIndex), points.length - 1)
  }, [inspectedIndex, points.length])

  const activePoint = activeIndex >= 0 ? points[activeIndex] : undefined
  const previousPoint = activeIndex > 0 ? points[activeIndex - 1] : undefined

  const isCompact = containerWidth < 460
  const chartHeight = isCompact ? 200 : 232
  const padLeft = isCompact ? 34 : 42
  const padRight = isCompact ? 14 : 20
  const padTop = 18
  const padBottom = 30
  const innerWidth = Math.max(120, containerWidth - padLeft - padRight)
  const innerHeight = chartHeight - padTop - padBottom
  const baselineY = padTop + innerHeight

  const yDomain = useMemo(() => {
    if (metricMode === 'latency') {
      const maxVal = Math.max(
        REALTIME_LATENCY_THRESHOLD_SEC + 0.5,
        ...points.map((item) => item.avgLatencySec),
      )
      const ceiling = Math.max(3, Math.ceil(maxVal * 2) / 2)
      const ticks: number[] = []
      for (let v = 0; v <= ceiling; v += 1) {
        ticks.push(Number(v.toFixed(1)))
      }
      if (ticks[ticks.length - 1] < ceiling) {
        ticks.push(Number(ceiling.toFixed(1)))
      }
      return { ceiling, ticks }
    }

    const maxTools = Math.max(
      20,
      ...points.map((item) => Math.max(item.toolCallsPerMin, item.analysesPerMin)),
    )
    const ceiling = Math.ceil(maxTools / 10) * 10
    const step = ceiling <= 30 ? 10 : Math.ceil(ceiling / 4 / 5) * 5
    const ticks: number[] = []
    for (let v = 0; v <= ceiling; v += step) {
      ticks.push(v)
    }
    return { ceiling, ticks }
  }, [metricMode, points])

  const getX = useCallback(
    (index: number) => {
      if (points.length <= 1) return padLeft + innerWidth / 2
      return padLeft + (index / (points.length - 1)) * innerWidth
    },
    [innerWidth, padLeft, points.length],
  )

  const getY = useCallback(
    (value: number) => padTop + innerHeight - (value / yDomain.ceiling) * innerHeight,
    [innerHeight, padTop, yDomain.ceiling],
  )

  const primaryCoords = useMemo(
    () =>
      points.map((point, index) => ({
        x: getX(index),
        y: getY(metricMode === 'activity' ? point.toolCallsPerMin : point.avgLatencySec),
      })),
    [getX, getY, metricMode, points],
  )

  const secondaryCoords = useMemo(
    () =>
      metricMode === 'activity'
        ? points.map((point, index) => ({
            x: getX(index),
            y: getY(point.analysesPerMin),
          }))
        : [],
    [getX, getY, metricMode, points],
  )

  const primaryLinePath = useMemo(() => buildLinePath(primaryCoords), [primaryCoords])
  const primaryAreaPath = useMemo(
    () => buildAreaPath(primaryCoords, baselineY),
    [baselineY, primaryCoords],
  )
  const secondaryLinePath = useMemo(() => buildLinePath(secondaryCoords), [secondaryCoords])

  const xTickIndices = useMemo(() => {
    if (points.length === 0) return []
    if (points.length === 1) return [0]
    const targetCount = isCompact ? 4 : 6
    const step = Math.max(1, Math.ceil((points.length - 1) / (targetCount - 1)))
    const indices: number[] = []
    for (let i = 0; i < points.length; i += step) {
      indices.push(i)
    }
    if (indices[indices.length - 1] !== points.length - 1) {
      indices.push(points.length - 1)
    }
    return indices
  }, [isCompact, points.length])

  const handlePointerMove = (event: React.MouseEvent<SVGSVGElement>) => {
    if (points.length === 0) return
    const rect = event.currentTarget.getBoundingClientRect()
    const relativeX = event.clientX - rect.left - padLeft
    const clampedX = Math.min(Math.max(0, relativeX), innerWidth)
    const ratio = points.length <= 1 ? 0 : clampedX / innerWidth
    const index = Math.round(ratio * (points.length - 1))
    setInspectedIndex(index)
  }

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (points.length === 0) return
    if (event.key === 'ArrowLeft') {
      event.preventDefault()
      setInspectedIndex((prev) => {
        const current = prev ?? points.length - 1
        return Math.max(0, current - 1)
      })
    } else if (event.key === 'ArrowRight') {
      event.preventDefault()
      setInspectedIndex((prev) => {
        if (prev === null) return points.length - 1
        const next = prev + 1
        return next >= points.length - 1 ? null : next
      })
    } else if (event.key === 'Home') {
      event.preventDefault()
      setInspectedIndex(0)
    } else if (event.key === 'End' || event.key === 'Escape') {
      event.preventDefault()
      setInspectedIndex(null)
    }
  }

  const intervalLabel = `${intervalMs / 1000} detik`
  const isLiveRunning = !isLoading && !errorMessage && !isPaused && points.length > 0
  const activeLatencyHigh =
    activePoint !== undefined && activePoint.avgLatencySec >= REALTIME_LATENCY_THRESHOLD_SEC

  const chartAriaLabel =
    metricMode === 'activity'
      ? 'Grafik garis real-time dummy aktivitas AI: tool calls dan analisis per menit'
      : 'Grafik garis real-time dummy latensi rata-rata AI dalam detik'

  return (
    <section aria-labelledby={titleId} className="tb-admin-card p-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 id={titleId} className="text-[15px] font-bold text-[#0B2545]">
              Aktivitas AI Real-Time
            </h2>

            <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#0B2545]">
              <span
                aria-hidden="true"
                className={`size-2 rounded-full ${
                  isLiveRunning ? 'tb-live-dot bg-[#10B981]' : 'bg-[#4B6584]'
                }`}
              />
              {isLoading
                ? 'Memuat'
                : errorMessage
                  ? 'Gangguan'
                  : points.length === 0
                    ? 'Kosong'
                    : isPaused
                      ? 'Dijeda'
                      : 'Live'}
            </span>

            <span className="rounded border border-[#FCD34D] bg-[#FFFBEB] px-2 py-0.5 text-[11px] font-semibold text-[#9A470A]">
              Data Dummy
            </span>
          </div>

          <p className="mt-1 text-[12px] text-[#4B6584]">
            {prefersReducedMotion && isPaused && points.length > 0
              ? 'Dijeda otomatis mengikuti preferensi reduced motion. Klik Lanjutkan untuk menjalankan.'
              : `Generator simulasi lokal, diperbarui tiap ${intervalLabel} (bukan metrik produksi).`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Pilih metrik grafik real-time"
            className="inline-flex rounded-lg border border-[#D2E6EE] bg-[#F4F9FC] p-0.5"
          >
            <button
              type="button"
              aria-pressed={metricMode === 'activity'}
              onClick={() => setMetricMode('activity')}
              className={`min-h-[44px] rounded-md px-3 text-[12px] font-semibold transition-colors sm:min-h-[32px] ${
                metricMode === 'activity'
                  ? 'bg-[#134074] text-white'
                  : 'text-[#4B6584] hover:text-[#0B2545]'
              }`}
            >
              Aktivitas
            </button>
            <button
              type="button"
              aria-pressed={metricMode === 'latency'}
              onClick={() => setMetricMode('latency')}
              className={`min-h-[44px] rounded-md px-3 text-[12px] font-semibold transition-colors sm:min-h-[32px] ${
                metricMode === 'latency'
                  ? 'bg-[#134074] text-white'
                  : 'text-[#4B6584] hover:text-[#0B2545]'
              }`}
            >
              Latensi
            </button>
          </div>

          <div>
            <label htmlFor={intervalSelectId} className="sr-only">
              Interval pembaruan grafik
            </label>
            <select
              id={intervalSelectId}
              value={intervalMs}
              disabled={isLoading || Boolean(errorMessage)}
              onChange={(event) => setIntervalMs(Number(event.target.value) as TelemetryIntervalMs)}
              className="min-h-[44px] rounded-lg border border-[#D2E6EE] bg-white px-2.5 text-[12px] font-semibold text-[#0B2545] hover:bg-[#F7FBFC] disabled:opacity-60 sm:min-h-[36px]"
            >
              {INTERVAL_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  Tiap {option.label}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            disabled={isLoading || Boolean(errorMessage)}
            onClick={handleTogglePause}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#134074] bg-[#134074] px-3 text-[12px] font-semibold text-white transition-colors hover:bg-[#1D4E89] disabled:opacity-60 sm:min-h-[36px]"
          >
            {isLiveRunning ? (
              <>
                <Pause className="size-3.5" aria-hidden="true" />
                <span>Jeda</span>
              </>
            ) : (
              <>
                <Play className="size-3.5" aria-hidden="true" />
                <span>{points.length === 0 ? 'Mulai Stream' : 'Lanjutkan'}</span>
              </>
            )}
          </button>

          {points.length > 0 && isPaused && !isLoading && !errorMessage && (
            <button
              type="button"
              onClick={appendSample}
              className="inline-flex min-h-[44px] items-center gap-1 rounded-lg border border-[#D2E6EE] bg-white px-2.5 text-[12px] font-semibold text-[#134074] transition-colors hover:bg-[#E0F2F7] sm:min-h-[36px]"
            >
              <Plus className="size-3.5" aria-hidden="true" />
              <span>1 Sampel</span>
            </button>
          )}

          <button
            type="button"
            disabled={isLoading || Boolean(errorMessage) || points.length === 0}
            onClick={handleClear}
            aria-label="Kosongkan titik grafik"
            className="inline-flex min-h-[44px] items-center gap-1 rounded-lg border border-[#D2E6EE] bg-white px-2.5 text-[12px] font-semibold text-[#4B6584] transition-colors hover:bg-[#FFF1ED] hover:text-[#A33D26] disabled:opacity-50 sm:min-h-[36px]"
          >
            <Trash2 className="size-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Kosongkan</span>
          </button>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-end justify-between gap-4 border-t border-[#EAF2F6] pt-4">
        {activePoint && !isLoading && !errorMessage ? (
          metricMode === 'activity' ? (
            <div className="flex flex-wrap items-center gap-6">
              <div>
                <p className="flex items-center gap-1.5 text-[12px] font-medium text-[#4B6584]">
                  <span className="size-2.5 rounded-sm bg-[#0096B4]" aria-hidden="true" />
                  Tool calls / menit
                </p>
                <div className="mt-0.5 flex items-baseline gap-2">
                  <span className="font-mono-tb text-[22px] font-bold leading-none text-[#0B2545]">
                    {activePoint.toolCallsPerMin}
                  </span>
                  <span className="text-[11px] text-[#4B6584]">
                    {formatDelta(activePoint.toolCallsPerMin, previousPoint?.toolCallsPerMin, 'call')}
                  </span>
                </div>
              </div>

              <div>
                <p className="flex items-center gap-1.5 text-[12px] font-medium text-[#4B6584]">
                  <span className="size-2.5 rounded-sm bg-[#134074]" aria-hidden="true" />
                  Analisis AI / menit
                </p>
                <div className="mt-0.5 flex items-baseline gap-2">
                  <span className="font-mono-tb text-[22px] font-bold leading-none text-[#0B2545]">
                    {activePoint.analysesPerMin}
                  </span>
                  <span className="text-[11px] text-[#4B6584]">
                    {formatDelta(activePoint.analysesPerMin, previousPoint?.analysesPerMin, 'analisis')}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-6">
              <div>
                <p className="flex items-center gap-1.5 text-[12px] font-medium text-[#4B6584]">
                  <span className="size-2.5 rounded-sm bg-[#006B82]" aria-hidden="true" />
                  Latensi rata-rata
                </p>
                <div className="mt-0.5 flex items-baseline gap-2">
                  <span
                    className={`font-mono-tb text-[22px] font-bold leading-none ${
                      activeLatencyHigh ? 'text-[#A33D26]' : 'text-[#0B2545]'
                    }`}
                  >
                    {activePoint.avgLatencySec.toFixed(1)} dtk
                  </span>
                  <span className="text-[11px] text-[#4B6584]">
                    {formatDelta(activePoint.avgLatencySec, previousPoint?.avgLatencySec, 'dtk', 1)}
                  </span>
                </div>
              </div>

              <div>
                <p className="flex items-center gap-1.5 text-[12px] font-medium text-[#4B6584]">
                  <span className="h-0.5 w-3 bg-[#D97706]" aria-hidden="true" />
                  Batas tinjauan
                </p>
                <p className="font-mono-tb mt-0.5 text-[15px] font-semibold text-[#9A470A]">
                  {REALTIME_LATENCY_THRESHOLD_SEC.toFixed(1)} dtk
                </p>
              </div>
            </div>
          )
        ) : (
          <p className="text-[12px] text-[#4B6584]">
            {isLoading
              ? 'Menyiapkan tampilan grafik...'
              : errorMessage
                ? 'Data grafik belum dapat ditampilkan.'
                : 'Belum ada sampel yang direkam pada sesi ini.'}
          </p>
        )}

        {activePoint && !isLoading && !errorMessage && (
          <p className="font-mono-tb text-[11px] text-[#4B6584]">
            {inspectedIndex === null ? 'Terbaru' : `Sampel #${activeIndex + 1}`} • {activePoint.timeLabel} WIB
          </p>
        )}
      </div>

      <div ref={containerRef} className="mt-3 w-full min-h-[200px] sm:min-h-[232px]">
        {isLoading ? (
          <div
            role="status"
            aria-label="Memuat grafik telemetri"
            className="grid h-[200px] place-items-center rounded-lg border border-[#E6F0F4] bg-[#F7FBFC] sm:h-[232px]"
          >
            <p className="text-[13px] font-medium text-[#4B6584]">Memuat data telemetri...</p>
          </div>
        ) : errorMessage ? (
          <div
            role="alert"
            className="flex h-[200px] flex-col items-center justify-center gap-2.5 rounded-lg border border-[#F5B8A8] bg-[#FFF1ED] px-4 text-center sm:h-[232px]"
          >
            <p className="text-[13px] font-semibold text-[#A33D26]">{errorMessage}</p>
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="min-h-[44px] rounded-lg border border-[#A33D26] bg-white px-4 text-[12px] font-semibold text-[#A33D26] hover:bg-[#FFF8F6] sm:min-h-[36px]"
              >
                Coba Lagi
              </button>
            )}
          </div>
        ) : points.length === 0 ? (
          <div className="flex h-[200px] flex-col items-center justify-center gap-2.5 rounded-lg border border-dashed border-[#C5DAE4] bg-[#F7FBFC] px-4 text-center sm:h-[232px]">
            <p className="text-[13px] font-semibold text-[#0B2545]">
              Grafik kosong. Belum ada sampel pada sesi ini.
            </p>
            <p className="text-[12px] text-[#4B6584]">
              Mulai kembali stream untuk mengisi data dummy real-time.
            </p>
            <button
              type="button"
              onClick={handleStartStream}
              className="mt-1 inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[#134074] px-4 text-[12px] font-semibold text-white hover:bg-[#1D4E89] sm:min-h-[36px]"
            >
              <Play className="size-3.5" aria-hidden="true" />
              <span>Mulai Stream</span>
            </button>
          </div>
        ) : (
          <div
            tabIndex={0}
            aria-label={`${chartAriaLabel}. Gunakan tombol panah kiri dan kanan untuk memeriksa tiap titik.`}
            onKeyDown={handleKeyDown}
            className="rounded-lg outline-offset-4"
          >
            <svg
              role="img"
              aria-label={chartAriaLabel}
              width={containerWidth}
              height={chartHeight}
              viewBox={`0 0 ${containerWidth} ${chartHeight}`}
              className="block max-w-full select-none"
              onMouseMove={handlePointerMove}
              onMouseLeave={() => setInspectedIndex(null)}
            >
              <defs>
                <linearGradient id={areaGradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0096B4" stopOpacity="0.18" />
                  <stop offset="100%" stopColor="#0096B4" stopOpacity="0.01" />
                </linearGradient>
                <linearGradient id={latencyGradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#006B82" stopOpacity="0.16" />
                  <stop offset="100%" stopColor="#006B82" stopOpacity="0.01" />
                </linearGradient>
              </defs>

              {yDomain.ticks.map((tick) => {
                const y = getY(tick)
                return (
                  <g key={tick}>
                    <line
                      x1={padLeft}
                      y1={y}
                      x2={containerWidth - padRight}
                      y2={y}
                      stroke={tick === 0 ? '#D2E6EE' : '#E6F0F4'}
                      strokeWidth="1"
                    />
                    <text
                      x={padLeft - 8}
                      y={y + 4}
                      textAnchor="end"
                      fontSize="11"
                      fill="#4B6584"
                      fontFamily="JetBrains Mono, ui-monospace, monospace"
                    >
                      {tick}
                    </text>
                  </g>
                )
              })}

              {metricMode === 'latency' && (
                <g>
                  <line
                    x1={padLeft}
                    y1={getY(REALTIME_LATENCY_THRESHOLD_SEC)}
                    x2={containerWidth - padRight}
                    y2={getY(REALTIME_LATENCY_THRESHOLD_SEC)}
                    stroke="#D97706"
                    strokeWidth="1.25"
                    strokeDasharray="5 4"
                  />
                  <text
                    x={containerWidth - padRight}
                    y={getY(REALTIME_LATENCY_THRESHOLD_SEC) - 6}
                    textAnchor="end"
                    fontSize="10"
                    fontWeight="600"
                    fill="#9A470A"
                    stroke="#FFFFFF"
                    strokeWidth="3"
                    paintOrder="stroke"
                    fontFamily="Plus Jakarta Sans, Manrope Variable, sans-serif"
                  >
                    Batas {REALTIME_LATENCY_THRESHOLD_SEC.toFixed(1)} dtk
                  </text>
                </g>
              )}

              <path
                d={primaryAreaPath}
                fill={metricMode === 'activity' ? `url(#${areaGradientId})` : `url(#${latencyGradientId})`}
              />

              <path
                d={primaryLinePath}
                fill="none"
                stroke={metricMode === 'activity' ? '#0096B4' : '#006B82'}
                strokeWidth="2.25"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {metricMode === 'activity' && secondaryLinePath && (
                <path
                  d={secondaryLinePath}
                  fill="none"
                  stroke="#134074"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {activeIndex >= 0 && primaryCoords[activeIndex] && (
                <g>
                  <line
                    x1={primaryCoords[activeIndex].x}
                    y1={padTop}
                    x2={primaryCoords[activeIndex].x}
                    y2={baselineY}
                    stroke="#7FBCD2"
                    strokeWidth="1"
                    strokeDasharray="3 3"
                  />

                  {metricMode === 'activity' && secondaryCoords[activeIndex] && (
                    <circle
                      cx={secondaryCoords[activeIndex].x}
                      cy={secondaryCoords[activeIndex].y}
                      r="4.5"
                      fill="#134074"
                      stroke="#FFFFFF"
                      strokeWidth="2"
                    />
                  )}

                  <circle
                    cx={primaryCoords[activeIndex].x}
                    cy={primaryCoords[activeIndex].y}
                    r="5"
                    fill={
                      metricMode === 'latency' && activeLatencyHigh
                        ? '#A33D26'
                        : metricMode === 'activity'
                          ? '#0096B4'
                          : '#006B82'
                    }
                    stroke="#FFFFFF"
                    strokeWidth="2"
                  />
                </g>
              )}

              {xTickIndices.map((index) => {
                const point = points[index]
                if (!point) return null
                const anchor =
                  index === 0 && points.length > 1
                    ? 'start'
                    : index === points.length - 1 && points.length > 1
                      ? 'end'
                      : 'middle'

                return (
                  <text
                    key={point.id}
                    x={getX(index)}
                    y={chartHeight - 10}
                    textAnchor={anchor}
                    fontSize="11"
                    fill="#4B6584"
                    fontFamily="JetBrains Mono, ui-monospace, monospace"
                  >
                    {point.timeLabel}
                  </text>
                )
              })}
            </svg>
          </div>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#4B6584]">
        <span>Rentang: {points.length} / {MAX_POINTS} sampel terakhir</span>
        <span>Arahkan kursor atau fokus grafik lalu tekan panah kiri/kanan untuk memeriksa titik.</span>
      </div>
    </section>
  )
}
