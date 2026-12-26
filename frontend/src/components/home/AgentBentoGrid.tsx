import { useState, type PointerEvent, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, MessageSquareText, ScanEye, UserSearch } from 'lucide-react'
import { OCEAN_EASE, fadeUp, staggerContainer, viewportOnce } from '@/lib/ocean-motion'

function handleSpotlight(event: PointerEvent<HTMLElement>) {
  const rect = event.currentTarget.getBoundingClientRect()
  event.currentTarget.style.setProperty('--mx', `${event.clientX - rect.left}px`)
  event.currentTarget.style.setProperty('--my', `${event.clientY - rect.top}px`)
}

function SpotlightCard({ className = '', children }: { className?: string; children: ReactNode }) {
  return (
    <motion.article
      variants={fadeUp}
      onPointerMove={handleSpotlight}
      className={`tb-spotlight flex flex-col justify-between p-6 ${className}`}
    >
      {children}
    </motion.article>
  )
}

const OBSERVER_QA = [
  {
    q: 'Sudah sampai mana?',
    a: 'Tahap 2 (halaman katalog): 20 dari 25 produk sudah selesai diunggah.',
  },
  {
    q: 'Sisa revisi berapa?',
    a: 'Masih ada 1 kali revisi gratis dari jatah awal 2 kali revisi.',
  },
]

const TONES = [
  { id: 'ramah', label: 'Ramah', preview: 'Siap Kak! Warnanya langsung kami rapikan, lalu untuk halaman admin saya kirim rincian biayanya dulu ya.' },
  { id: 'profesional', label: 'Rapi', preview: 'Terima kasih atas masukannya. Perubahan warna masuk revisi gratis, sedangkan halaman admin akan dibuatkan penawaran terpisah.' },
]

export function AgentBentoGrid() {
  const [qaIndex, setQaIndex] = useState(0)
  const [toneId, setToneId] = useState('ramah')
  const currentQa = OBSERVER_QA[qaIndex] ?? OBSERVER_QA[0]
  const currentTone = TONES.find((item) => item.id === toneId) ?? TONES[0]

  return (
    <section id="agen" className="relative scroll-mt-20 bg-[#F0F7FA] pt-20 pb-24 lg:pt-24">
      <div className="mx-auto max-w-[1160px] px-4 sm:px-6">
        <motion.div
          variants={staggerContainer}
          initial="hidden"
          whileInView="visible"
          viewport={viewportOnce}
          className="max-w-[620px]"
        >
          <motion.p
            variants={fadeUp}
            className="tb-mono text-[12px] font-bold tracking-wider text-[#006B82] uppercase"
          >
            Cara TrustBridge membantu
          </motion.p>
          <motion.h2
            variants={fadeUp}
            className="mt-2 text-[30px] leading-[1.1] font-extrabold tracking-[-0.03em] text-[#0B2545] sm:text-[40px]"
          >
            Tiga asisten sederhana untuk proyek lebih tenang.
          </motion.h2>
          <motion.p variants={fadeUp} className="mt-3 text-[15px] text-[#4B6584]">
            Dirancang agar klien dan freelancer sama-sama paham posisi proyek tanpa perlu mengerti istilah teknis.
          </motion.p>
        </motion.div>

        <motion.div
          variants={staggerContainer}
          initial="hidden"
          whileInView="visible"
          viewport={viewportOnce}
          className="mt-10 grid gap-5 lg:grid-cols-3"
        >
          <SpotlightCard>
            <div>
              <span className="grid size-10 place-items-center rounded-xl bg-[#E0F2F7] text-[#006B82]">
                <MessageSquareText className="size-5" strokeWidth={1.75} aria-hidden="true" />
              </span>
              <h3 className="mt-4 text-[18px] font-bold tracking-[-0.02em] text-[#0B2545]">
                Bantu Jawab Permintaan Baru
              </h3>
              <p className="mt-2 text-[13.5px] leading-relaxed text-[#4B6584]">
                Untuk freelancer: pilah permintaan klien, hitung biaya tambahan, dan siapkan draf balasan sopan.
              </p>
            </div>

            <div className="mt-5 border-t border-[#E6F0F4] pt-4">
              <div className="relative inline-flex rounded-full border border-[#D2E6EE] bg-[#F7FBFC] p-1">
                {TONES.map((item) => {
                  const active = item.id === toneId
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setToneId(item.id)}
                      className={`relative min-h-[32px] rounded-full px-3.5 py-1 text-[12px] font-semibold transition-colors ${
                        active ? 'text-white' : 'text-[#4B6584] hover:text-[#0B2545]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="simple-tone-pill"
                          transition={{ duration: 0.35, ease: OCEAN_EASE }}
                          className="absolute inset-0 rounded-full bg-[#134074]"
                        />
                      )}
                      <span className="relative">{item.label}</span>
                    </button>
                  )
                })}
              </div>

              <div className="mt-3 min-h-[82px]">
                <AnimatePresence mode="wait">
                  <motion.p
                    key={currentTone.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.22, ease: OCEAN_EASE }}
                    className="rounded-xl bg-[#F4F9FC] p-3 text-[12.5px] leading-relaxed text-[#0B2545]"
                  >
                    &ldquo;{currentTone.preview}&rdquo;
                  </motion.p>
                </AnimatePresence>
              </div>
            </div>
          </SpotlightCard>

          <SpotlightCard>
            <div>
              <span className="grid size-10 place-items-center rounded-xl bg-[#E0F2F7] text-[#006B82]">
                <ScanEye className="size-5" strokeWidth={1.75} aria-hidden="true" />
              </span>
              <h3 className="mt-4 text-[18px] font-bold tracking-[-0.02em] text-[#0B2545]">
                Pantau Progres Tanpa Bingung
              </h3>
              <p className="mt-2 text-[13.5px] leading-relaxed text-[#4B6584]">
                Untuk klien: tanyakan perkembangan proyek kapan saja. Jawaban selalu berdasarkan catatan kerja asli.
              </p>
            </div>

            <div className="mt-5 border-t border-[#E6F0F4] pt-4">
              <div className="flex flex-wrap gap-1.5">
                {OBSERVER_QA.map((item, index) => (
                  <button
                    key={item.q}
                    type="button"
                    aria-pressed={index === qaIndex}
                    onClick={() => setQaIndex(index)}
                    className={`min-h-[32px] rounded-full border px-3 py-1 text-[12px] font-semibold transition-colors ${
                      index === qaIndex
                        ? 'border-[#134074] bg-[#134074] text-white'
                        : 'border-[#D2E6EE] bg-white text-[#4B6584] hover:bg-[#E0F2F7]'
                    }`}
                  >
                    {item.q}
                  </button>
                ))}
              </div>

              <div className="mt-3 min-h-[82px]" aria-live="polite">
                <AnimatePresence mode="wait">
                  <motion.p
                    key={currentQa.q}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.22, ease: OCEAN_EASE }}
                    className="rounded-xl bg-[#F4F9FC] p-3 text-[12.5px] leading-relaxed text-[#0B2545]"
                  >
                    {currentQa.a}
                  </motion.p>
                </AnimatePresence>
              </div>
            </div>
          </SpotlightCard>

          <SpotlightCard>
            <div>
              <span className="grid size-10 place-items-center rounded-xl bg-[#E0F2F7] text-[#006B82]">
                <UserSearch className="size-5" strokeWidth={1.75} aria-hidden="true" />
              </span>
              <h3 className="mt-4 text-[18px] font-bold tracking-[-0.02em] text-[#0B2545]">
                Cari Partner yang Cocok
              </h3>
              <p className="mt-2 text-[13.5px] leading-relaxed text-[#4B6584]">
                Membantu memilih freelancer sesuai kebutuhan proyek lengkap dengan alasannya, bukan sekadar angka skor.
              </p>
            </div>

            <ul className="mt-5 space-y-2 border-t border-[#E6F0F4] pt-4 text-[13px] text-[#0B2545]">
              {[
                'Keahlian sesuai jenis website yang dibutuhkan',
                'Ketersediaan jadwal terlihat jelas di awal',
                'Daftar harga tambahan transparan sejak mulai',
              ].map((point) => (
                <li key={point} className="flex items-start gap-2">
                  <Check
                    className="mt-0.5 size-4 shrink-0 text-[#047857]"
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </SpotlightCard>
        </motion.div>
      </div>
    </section>
  )
}
