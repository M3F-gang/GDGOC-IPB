import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { CheckCircle2, Lock, ShieldCheck } from 'lucide-react'
import { OceanBackdrop } from '@/components/ocean/OceanBackdrop'
import { OCEAN_EASE } from '@/lib/ocean-motion'

interface FlowStep {
  id: string
  title: string
  hint: string
  description: string
  contractState: string
  moneyState: string
  nextActor: string
}

const STEPS: FlowStep[] = [
  {
    id: 'pesan',
    title: 'Terima Pesan',
    hint: 'Dengan izin kamu',
    description:
      'Saat ada permintaan baru di chat proyek, AI hanya membacanya jika kedua pihak sudah memberi izin. Nama dan kontak pribadimu tetap disembunyikan.',
    contractState: 'Kesepakatan awal tetap aman',
    moneyState: 'Tidak ada dana yang berpindah',
    nextActor: 'Sistem mulai mengecek kesepakatan awal',
  },
  {
    id: 'cek',
    title: 'Cek Kesepakatan',
    hint: 'Bandingkan lingkup',
    description:
      'Permintaan baru dicocokkan dengan daftar pekerjaan dan jatah revisi yang sudah kamu sepakati di awal proyek.',
    contractState: 'Hanya membaca, tidak mengubah isi',
    moneyState: 'Tidak ada dana yang berpindah',
    nextActor: 'Memilah mana revisi dan mana fitur baru',
  },
  {
    id: 'pilah',
    title: 'Pilah Permintaan',
    hint: 'Revisi atau baru',
    description:
      'Setiap poin dipisahkan dengan jelas: mana yang masih revisi gratis, mana yang fitur baru, dan mana yang masih perlu ditanyakan lagi.',
    contractState: 'Kesepakatan awal tetap utuh',
    moneyState: 'Belum ada tagihan tambahan',
    nextActor: 'Menghitung biaya jika ada fitur baru',
  },
  {
    id: 'hitung',
    title: 'Hitung Biaya',
    hint: 'Sesuai daftar harga',
    description:
      'Kalau ada fitur baru, biayanya dihitung otomatis memakai daftar harga freelancer. Tidak ada angka tebakan.',
    contractState: 'Disiapkan sebagai draf sementara',
    moneyState: 'Masih simulasi, belum disetujui',
    nextActor: 'Menyerahkan draf untuk diperiksa manusia',
  },
  {
    id: 'tunggu',
    title: 'Tunggu Persetujuan',
    hint: 'Kamu yang putuskan',
    description:
      'AI berhenti sampai di sini. Perubahan hanya berlaku jika Freelancer dan Klien sama-sama klik setuju.',
    contractState: 'Berubah hanya jika keduanya setuju',
    moneyState: 'AI tidak bisa melepas dana',
    nextActor: 'Persetujuan Freelancer, lalu Klien',
  },
]

export function SonarWorkflowSection() {
  const [active, setActive] = useState(0)
  const current = STEPS[active] ?? STEPS[0]
  const progress = (active / (STEPS.length - 1)) * 100

  return (
    <section
      id="alur"
      className="tb-on-dark relative isolate scroll-mt-20 overflow-hidden py-20 text-white lg:py-24"
    >
      <OceanBackdrop
        variant="abyss"
        imageSrc="/assets/ocean/abyss-water-light.webp"
        imageClassName="inset-0 h-full w-full opacity-40"
      />

      <div className="mx-auto max-w-[1100px] px-4 sm:px-6">
        <div className="max-w-[620px]">
          <p className="tb-mono text-[12px] font-bold tracking-wider text-[#7DD3E8] uppercase">
            Alur kerja sederhana
          </p>
          <h2 className="mt-2 text-[30px] leading-[1.1] font-extrabold tracking-[-0.03em] text-white sm:text-[40px]">
            Lima langkah jelas, lalu keputusan tetap di tanganmu.
          </h2>
          <p className="mt-2.5 text-[14px] text-[#9CC0DB]">
            Klik tiap langkah di bawah untuk melihat detailnya.
          </p>
        </div>

        <div className="relative mt-10">
          <div
            aria-hidden="true"
            className="absolute top-5 right-[10%] left-[10%] hidden h-px bg-white/15 md:block"
          >
            <motion.div
              animate={{ width: `${progress}%` }}
              transition={{ duration: 0.6, ease: OCEAN_EASE }}
              className="tb-flow h-full"
            />
          </div>

          <div role="tablist" aria-label="Langkah kerja TrustBridge" className="grid gap-2 md:grid-cols-5">
            {STEPS.map((step, index) => {
              const isActive = index === active
              return (
                <button
                  key={step.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActive(index)}
                  className={`flex items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors md:flex-col md:items-center md:text-center ${
                    isActive ? 'bg-white/[0.07]' : 'hover:bg-white/[0.04]'
                  }`}
                >
                  <span
                    className={`relative z-10 grid size-10 shrink-0 place-items-center rounded-full text-[13px] font-bold transition-colors ${
                      isActive
                        ? 'tb-sonar bg-[#4FD1E5] text-[#04122A]'
                        : 'bg-[#0D2C54] text-[#9CC0DB] ring-1 ring-white/15'
                    }`}
                  >
                    <span className="tb-mono">{index + 1}</span>
                  </span>
                  <span>
                    <span className={`block text-[13px] font-bold ${isActive ? 'text-white' : 'text-[#CBE1F2]'}`}>
                      {step.title}
                    </span>
                    <span className="block text-[11px] text-[#8FB6D1]">{step.hint}</span>
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        <div className="mt-8 grid gap-4 md:grid-cols-2" role="tabpanel">
          <AnimatePresence mode="wait">
            <motion.div
              key={`desc-${current.id}`}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.3, ease: OCEAN_EASE }}
              className="rounded-3xl border border-white/10 bg-white/[0.05] p-6"
            >
              <p className="tb-mono text-[11px] font-bold text-[#7DD3E8]">
                LANGKAH {active + 1} DARI {STEPS.length}
              </p>
              <h3 className="mt-1 text-[20px] font-bold tracking-[-0.02em] text-white">
                {current.title}
              </h3>
              <p className="mt-2 text-[14px] leading-relaxed text-[#CBE1F2]">
                {current.description}
              </p>
              {active === STEPS.length - 1 && (
                <div className="mt-4 flex items-center gap-3 rounded-2xl bg-[#0E4A3A]/60 px-4 py-3 text-[13px] text-[#D1FAE5]">
                  <ShieldCheck className="size-5 shrink-0 text-[#6EE7B7]" strokeWidth={1.75} aria-hidden="true" />
                  <span>Disetujui dua tahap: Freelancer dulu, lalu Klien.</span>
                </div>
              )}
            </motion.div>
          </AnimatePresence>

          <AnimatePresence mode="wait">
            <motion.div
              key={`status-${current.id}`}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.3, ease: OCEAN_EASE }}
              className="rounded-3xl border border-white/10 bg-[#04122A]/80 p-6"
            >
              <p className="text-[11px] font-bold tracking-wide text-[#8FB6D1] uppercase">
                Yang terjadi di tahap ini
              </p>
              <dl className="mt-4 space-y-3 text-[13px]">
                <div className="flex items-start gap-2.5 rounded-xl bg-white/[0.04] px-3.5 py-2.5">
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#6EE7B7]" strokeWidth={1.75} aria-hidden="true" />
                  <div>
                    <dt className="text-[11px] font-semibold text-[#8FB6D1]">Status kesepakatan</dt>
                    <dd className="font-medium text-white">{current.contractState}</dd>
                  </div>
                </div>
                <div className="flex items-start gap-2.5 rounded-xl bg-white/[0.04] px-3.5 py-2.5">
                  <Lock className="mt-0.5 size-4 shrink-0 text-[#7DD3E8]" strokeWidth={1.75} aria-hidden="true" />
                  <div>
                    <dt className="text-[11px] font-semibold text-[#8FB6D1]">Keamanan dana</dt>
                    <dd className="font-medium text-white">{current.moneyState}</dd>
                  </div>
                </div>
                <div className="flex items-start gap-2.5 rounded-xl bg-white/[0.04] px-3.5 py-2.5">
                  <ShieldCheck className="mt-0.5 size-4 shrink-0 text-[#FCD34D]" strokeWidth={1.75} aria-hidden="true" />
                  <div>
                    <dt className="text-[11px] font-semibold text-[#8FB6D1]">Langkah berikutnya</dt>
                    <dd className="font-medium text-white">{current.nextActor}</dd>
                  </div>
                </div>
              </dl>
            </motion.div>
          </AnimatePresence>
        </div>

        <p className="mt-6 flex items-start gap-2.5 text-[13px] text-[#B8D7EB]">
          <Lock className="mt-0.5 size-4 shrink-0 text-[#F4A590]" strokeWidth={1.75} aria-hidden="true" />
          <span>
            AI hanya membantu merapikan dan menghitung. AI tidak bisa mengubah kesepakatan atau mencairkan dana tanpa persetujuanmu.
          </span>
        </p>
      </div>
    </section>
  )
}
