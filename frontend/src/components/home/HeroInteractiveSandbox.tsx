import { useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Check, ShieldCheck } from 'lucide-react'
import { AnimatedRupiah } from '@/components/ocean/AnimatedRupiah'
import { formatRupiah } from '@/lib/admin-format'
import { useAmbientPaused } from '@/lib/ambient-motion'
import { OCEAN_EASE } from '@/lib/ocean-motion'

interface SandboxRequest {
  id: string
  label: string
  kind: 'revisi' | 'tambahan'
  amountIdr: number
}

const BASE_VALUE_IDR = 2_000_000

const REQUESTS: SandboxRequest[] = [
  { id: 'warna', label: 'Ganti warna tombol', kind: 'revisi', amountIdr: 0 },
  { id: 'huruf', label: 'Ganti jenis huruf', kind: 'revisi', amountIdr: 0 },
  { id: 'dasbor', label: 'Tambah halaman admin', kind: 'tambahan', amountIdr: 500_000 },
  { id: 'bayar', label: 'Tambah bayar online', kind: 'tambahan', amountIdr: 750_000 },
]

export function HeroInteractiveSandbox() {
  const [selected, setSelected] = useState<string[]>(['warna', 'huruf'])
  const [calcTick, setCalcTick] = useState(0)
  const paused = useAmbientPaused()
  const reduceMotion = useReducedMotion()

  const extra = REQUESTS.filter((item) => selected.includes(item.id)).reduce(
    (sum, item) => sum + item.amountIdr,
    0,
  )
  const total = BASE_VALUE_IDR + extra
  const floating = !paused && !reduceMotion

  function toggle(id: string) {
    setSelected((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]))
    setCalcTick((tick) => tick + 1)
  }

  return (
    <section aria-label="Coba simulasi pemilahan biaya proyek">
      <motion.div
        animate={floating ? { y: [0, -6, 0] } : { y: 0 }}
        transition={
          floating
            ? { duration: 7, repeat: Infinity, ease: 'easeInOut' }
            : { duration: 0.4, ease: OCEAN_EASE }
        }
        className="overflow-hidden rounded-3xl border border-white/10 bg-[#071E3D]/95 shadow-[0_32px_80px_-32px_rgba(7,30,61,0.7)] backdrop-blur-xl"
      >
        <div className="flex items-start justify-between gap-3 bg-[#E0F2F7] px-5 py-4 text-[#0B2545]">
          <div>
            <p className="text-[15px] leading-tight font-bold">Contoh Proyek Website</p>
            <p className="mt-0.5 text-[12px] text-[#4B6584]">
              Kesepakatan awal Rp2.000.000 • Jatah 2x revisi gratis
            </p>
          </div>
          <span className="shrink-0 whitespace-nowrap rounded-full border border-[#9AD2E3] bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#006B82]">
            Coba klik
          </span>
        </div>

        <div className="space-y-2 px-4 pt-4 pb-3">
          <p className="px-1 text-[11px] font-semibold tracking-wide text-[#8FB6D1] uppercase">
            Pilih permintaan klien untuk melihat dampaknya
          </p>
          {REQUESTS.map((item) => {
            const active = selected.includes(item.id)
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={active}
                onClick={() => toggle(item.id)}
                className={`flex min-h-[48px] w-full flex-wrap items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 text-left transition-colors sm:flex-nowrap sm:gap-3 sm:px-4 ${
                  active
                    ? 'border-[#0096B4]/70 bg-[#0D2C54]'
                    : 'border-white/10 bg-white/[0.04] hover:border-white/25'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <span
                    aria-hidden="true"
                    className={`grid size-5 shrink-0 place-items-center rounded-md border transition-colors ${
                      active
                        ? 'border-[#4FD1E5] bg-[#4FD1E5] text-[#071E3D]'
                        : 'border-white/30 bg-transparent'
                    }`}
                  >
                    {active && <Check className="size-3.5" strokeWidth={2.5} />}
                  </span>
                  <span className="text-[14px] font-semibold text-white">{item.label}</span>
                </span>

                <span className="min-w-0 text-left sm:min-w-[126px] sm:text-right">
                  <AnimatePresence mode="wait" initial={false}>
                    {active ? (
                      <motion.span
                        key="on"
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.22, ease: OCEAN_EASE }}
                        className={`tb-mono inline-flex rounded-full px-2.5 py-1 text-[11px] font-bold ${
                          item.kind === 'revisi'
                            ? 'bg-[#0E4A3A] text-[#6EE7B7]'
                            : 'bg-[#4A320F] text-[#FCD34D]'
                        }`}
                      >
                        {item.kind === 'revisi'
                          ? 'Revisi • Gratis'
                          : `Fitur Baru • +${formatRupiah(item.amountIdr)}`}
                      </motion.span>
                    ) : (
                      <motion.span
                        key="off"
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.22, ease: OCEAN_EASE }}
                        className="text-[11px] font-medium text-[#8FB6D1]"
                      >
                        Belum dipilih
                      </motion.span>
                    )}
                  </AnimatePresence>
                </span>
              </button>
            )
          })}
        </div>

        <div className="mx-4 mb-4 rounded-2xl bg-[#0D2C54] px-4 py-3.5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[11px] text-[#9CC0DB]">Estimasi Total Proyek</p>
              <AnimatedRupiah value={total} className="text-[26px] leading-tight font-extrabold text-white" />
            </div>
            <div className="text-right">
              <p className="text-[11px] text-[#9CC0DB]">Biaya tambahan</p>
              <p className="tb-mono text-[14px] font-bold text-[#FCD34D]">+{formatRupiah(extra)}</p>
            </div>
          </div>
          <div className="mt-2.5 flex items-center gap-1.5 border-t border-white/10 pt-2.5 text-[11px] text-[#8FB6D1]">
            <ShieldCheck className="size-3.5 shrink-0 text-[#6EE7B7]" strokeWidth={1.75} aria-hidden="true" />
            <motion.span
              key={calcTick}
              initial={{ opacity: 0.35 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.45, ease: OCEAN_EASE }}
            >
              Dihitung otomatis dari daftar harga, baru jalan setelah disetujui bersama.
            </motion.span>
          </div>
        </div>
      </motion.div>

      <p className="mt-3 text-center text-[12px] text-[#4B6584]">
        Contoh simulasi interaktif tanpa uang sungguhan
      </p>
    </section>
  )
}
