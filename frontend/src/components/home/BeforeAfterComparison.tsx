import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { CheckCircle2, PlusCircle } from 'lucide-react'
import { OCEAN_EASE, fadeUp, staggerContainer, viewportOnce } from '@/lib/ocean-motion'

type Mode = 'biasa' | 'trustbridge'

const MODES: Array<{ id: Mode; label: string }> = [
  { id: 'biasa', label: 'Lewat Chat Biasa' },
  { id: 'trustbridge', label: 'Pakai TrustBridge' },
]

const MESSY_BUBBLES = [
  {
    from: 'Klien',
    text: 'Kak, ganti warna tombol ya. Sekalian tambah halaman admin dan bayar online, bisa kan?',
    tilt: '-rotate-1',
    side: 'sm:mr-10',
  },
  {
    from: 'Freelancer',
    text: 'Waduhh, ini masuk revisi dengan tambahan biaya kak. Karena scope nya terlalu jauh dari kesepakatan awal.',
    tilt: 'rotate-1',
    side: 'sm:ml-10',
  },
  {
    from: 'Klien',
    text: 'Kirain gak perlu biaya tambahan Kak...',
    tilt: '-rotate-[0.5deg]',
    side: 'sm:mr-16',
  },
]

const PAIN_POINTS = ['Belum tertulis dari awal', 'Bingung menentukan harga', 'Mudah salah paham']

export function BeforeAfterComparison() {
  const [mode, setMode] = useState<Mode>('biasa')
  const [tipOpen, setTipOpen] = useState(false)

  return (
    <section id="masalah" className="relative scroll-mt-20 bg-[#F8FCFE] pt-6 pb-20 lg:pb-24">
      <div className="mx-auto max-w-[1040px] px-4 sm:px-6">
        <motion.div
          variants={staggerContainer}
          initial="hidden"
          whileInView="visible"
          viewport={viewportOnce}
          className="mx-auto max-w-[660px] text-center"
        >
          <motion.p
            variants={fadeUp}
            className="tb-mono text-[12px] font-bold tracking-wider text-[#006B82] uppercase"
          >
            Masalah yang sering terjadi
          </motion.p>
          <motion.h2
            variants={fadeUp}
            className="mt-2 text-[30px] leading-[1.1] font-extrabold tracking-[-0.03em] text-[#0B2545] sm:text-[40px]"
          >
            Kenapa proyek sering ribut di kata <em className="text-[#B45309] not-italic">&ldquo;sekalian&rdquo;</em>?
          </motion.h2>
          <motion.p variants={fadeUp} className="mt-3 text-[15px] text-[#4B6584]">
            Bandingkan bedanya saat permintaan baru datang lewat chat biasa dan lewat TrustBridge.
          </motion.p>
        </motion.div>

        <div className="mt-8 flex justify-center">
          <div
            role="tablist"
            aria-label="Bandingkan chat biasa dengan TrustBridge"
            className="relative inline-flex rounded-full border border-[#D2E6EE] bg-white p-1"
          >
            {MODES.map((item) => {
              const active = item.id === mode
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setMode(item.id)}
                  className={`relative min-h-[40px] rounded-full px-4 py-2 text-[13px] font-semibold transition-colors sm:px-5 ${
                    active ? 'text-white' : 'text-[#4B6584] hover:text-[#0B2545]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="ba-pill"
                      transition={{ duration: 0.4, ease: OCEAN_EASE }}
                      className="absolute inset-0 rounded-full bg-[#134074]"
                    />
                  )}
                  <span className="relative">{item.label}</span>
                </button>
              )
            })}
          </div>
        </div>

        <div className="mt-8 min-h-[290px]">
          <AnimatePresence mode="wait">
            {mode === 'biasa' ? (
              <motion.div
                key="biasa"
                role="tabpanel"
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.35, ease: OCEAN_EASE }}
                className="mx-auto max-w-[600px] space-y-3"
              >
                {MESSY_BUBBLES.map((bubble, index) => (
                  <motion.div
                    key={bubble.text}
                    initial={{ opacity: 0, x: bubble.from === 'Klien' ? -12 : 12 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.08, duration: 0.4, ease: OCEAN_EASE }}
                    className={`${bubble.tilt} ${bubble.side} ${
                      bubble.from === 'Klien' ? 'sm:self-start' : 'sm:text-right'
                    }`}
                  >
                    <div
                      className={`inline-block max-w-full rounded-2xl border px-4 py-3 text-left text-[14px] ${
                        bubble.from === 'Klien'
                          ? 'border-[#D2E6EE] bg-white text-[#0B2545]'
                          : 'border-[#CBD5E1] bg-[#EEF2F6] text-[#334155]'
                      }`}
                    >
                      <span className="mb-0.5 block text-[11px] font-bold text-[#4B6584]">
                        {bubble.from}
                      </span>
                      {bubble.text}
                    </div>
                  </motion.div>
                ))}
                <div className="flex flex-wrap justify-center gap-2 pt-3">
                  {PAIN_POINTS.map((point) => (
                    <span
                      key={point}
                      className="rounded-full border border-[#F5B8A8] bg-[#FFF1ED] px-3 py-1 text-[12px] font-semibold text-[#C0563B]"
                    >
                      {point}
                    </span>
                  ))}
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="trustbridge"
                role="tabpanel"
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.35, ease: OCEAN_EASE }}
                className="grid items-stretch gap-4 md:grid-cols-[minmax(0,1fr)_72px_minmax(0,1fr)] md:gap-0"
              >
                <div className="rounded-3xl border border-[#D2E6EE] bg-white p-5 sm:p-6">
                  <p className="text-[11px] font-bold tracking-wide text-[#4B6584] uppercase">
                    Saat pesan masuk di TrustBridge
                  </p>
                  <p className="mt-3 text-[16px] leading-relaxed text-[#0B2545]">
                    &ldquo;Bisa ganti warna tombol dulu?{' '}
                    <span className="relative inline-block">
                      <button
                        type="button"
                        aria-describedby="sekalian-tip"
                        onMouseEnter={() => setTipOpen(true)}
                        onMouseLeave={() => setTipOpen(false)}
                        onFocus={() => setTipOpen(true)}
                        onBlur={() => setTipOpen(false)}
                        onClick={() => setTipOpen((prev) => !prev)}
                        className="font-bold text-[#0B2545] underline decoration-[#D97706] decoration-[3px] underline-offset-4"
                      >
                        Sekalian
                      </button>
                      <AnimatePresence>
                        {tipOpen && (
                          <motion.span
                            id="sekalian-tip"
                            role="tooltip"
                            initial={{ opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: 6 }}
                            transition={{ duration: 0.2, ease: OCEAN_EASE }}
                            className="absolute bottom-full left-1/2 z-10 mb-2 w-56 -translate-x-1/2 rounded-xl bg-[#071E3D] px-3 py-2 text-left text-[12px] leading-snug font-medium text-white"
                          >
                            TrustBridge otomatis mengenali permintaan tambahan di luar kesepakatan awal.
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </span>{' '}
                    tambahkan halaman admin dan bayar online, ya.&rdquo;
                  </p>
                  <p className="mt-4 text-[12px] text-[#4B6584]">
                    Ketuk atau arahkan kursor ke kata bergaris kuning.
                  </p>
                </div>

                <svg
                  aria-hidden="true"
                  viewBox="0 0 72 200"
                  preserveAspectRatio="none"
                  className="hidden h-full w-full md:block"
                >
                  <motion.path
                    d="M0 100 C36 100 36 50 72 50"
                    fill="none"
                    stroke="#0096B4"
                    strokeWidth="1.5"
                    strokeDasharray="4 4"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 0.8, ease: OCEAN_EASE }}
                  />
                  <motion.path
                    d="M0 100 C36 100 36 150 72 150"
                    fill="none"
                    stroke="#D97706"
                    strokeWidth="1.5"
                    strokeDasharray="4 4"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 0.8, delay: 0.15, ease: OCEAN_EASE }}
                  />
                </svg>

                <div className="grid gap-3">
                  <div className="rounded-2xl border border-[#A7F3D0] bg-[#ECFDF5] p-4">
                    <p className="flex items-center gap-1.5 text-[13px] font-bold text-[#047857]">
                      <CheckCircle2 className="size-4" strokeWidth={1.75} aria-hidden="true" />
                      Masuk Revisi (Gratis)
                    </p>
                    <p className="mt-1.5 text-[13px] text-[#0B2545]">
                      Ganti warna tombol masih termasuk jatah revisi awal. Biaya <strong className="tb-mono">Rp0</strong>.
                    </p>
                  </div>
                  <div className="rounded-2xl border border-[#FCD34D] bg-[#FFFBEB] p-4">
                    <p className="flex items-center gap-1.5 text-[13px] font-bold text-[#B45309]">
                      <PlusCircle className="size-4" strokeWidth={1.75} aria-hidden="true" />
                      Fitur Tambahan (Perlu Disetujui)
                    </p>
                    <p className="mt-1.5 text-[13px] text-[#0B2545]">
                      Halaman admin &amp; bayar online dibuatkan rincian biaya dulu. Dikerjakan hanya jika keduanya setuju.
                    </p>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </section>
  )
}
