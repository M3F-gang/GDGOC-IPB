import { useEffect } from 'react'
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from 'framer-motion'
import { TrustBridgeLogo } from '@/components/brand/TrustBridgeLogo'
import { OceanBackdrop } from '@/components/ocean/OceanBackdrop'
import { formatRupiah } from '@/lib/admin-format'
import { useAmbientPaused } from '@/lib/ambient-motion'
import type { DemoGoal, DemoRates, DemoRole } from '@/lib/demo-preferences'
import { OCEAN_EASE } from '@/lib/ocean-motion'
import { STEP_META } from '@/data/onboarding-data'

interface OnboardingPreviewStageProps {
  step: number
  role: DemoRole | null
  goal: DemoGoal | null
  rates: DemoRates
}

const CARD_CLASS = 'w-full max-w-[420px] rounded-3xl border border-white/15 bg-white/[0.06] p-6'

function FreelancerPreview() {
  return (
    <div className={CARD_CLASS}>
      <p className="tb-mono text-[11px] font-bold text-[#7DD3E8]">TAMPILAN FREELANCER</p>
      <ul className="mt-4 space-y-2.5 text-[13px]">
        {[
          { label: 'Ganti warna tombol', tag: 'Revisi', amount: 'Gratis', cls: 'text-[#6EE7B7]' },
          { label: 'Tambah halaman admin', tag: 'Baru', amount: '+Rp500.000', cls: 'text-[#FCD34D]' },
          { label: 'Tambah bayar online', tag: 'Baru', amount: '+Rp750.000', cls: 'text-[#FCD34D]' },
        ].map((row) => (
          <li key={row.label} className="flex items-center justify-between gap-3 text-white">
            <span>{row.label}</span>
            <span className={`tb-mono text-[12px] font-bold ${row.cls}`}>
              {row.tag} • {row.amount}
            </span>
          </li>
        ))}
      </ul>
      <div className="mt-5 rounded-2xl bg-[#0D2C54] px-4 py-3">
        <p className="text-[11px] text-[#9CC0DB]">Rincian biaya tambahan (menunggu setujumu)</p>
        <p className="tb-mono text-[22px] font-extrabold text-white">Rp1.250.000</p>
      </div>
    </div>
  )
}

function ClientPreview() {
  const rows = [
    { label: 'Tahap 1: Desain halaman utama', status: 'Sudah disetujui', cls: 'bg-[#0E4A3A] text-[#6EE7B7]' },
    { label: 'Tahap 2: Halaman katalog produk', status: 'Menunggu persetujuanmu', cls: 'bg-[#4A320F] text-[#FCD34D]' },
    { label: 'Tahap 3: Uji coba & serah terima', status: 'Berikutnya', cls: 'bg-white/10 text-[#B8D7EB]' },
  ]
  return (
    <div className={CARD_CLASS}>
      <p className="tb-mono text-[11px] font-bold text-[#7DD3E8]">TAMPILAN KLIEN</p>
      <ol className="mt-4 space-y-3 border-l border-white/20 pl-4">
        {rows.map((row) => (
          <li key={row.label} className="text-[13px] text-white">
            <span className="block font-semibold">{row.label}</span>
            <span className={`mt-1 inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold ${row.cls}`}>
              {row.status}
            </span>
          </li>
        ))}
      </ol>
    </div>
  )
}

function GoalPreview({ goal, rates }: { goal: DemoGoal | null; rates: DemoRates }) {
  let title = 'Pilih tujuanmu'
  let lines: string[] = ['Pratinjau ini berubah otomatis mengikuti pilihanmu di kanan.']
  let mono: string | null = null

  if (goal === 'samudra') {
    title = 'Contoh Proyek Website'
    lines = ['Harga awal Rp2.000.000', 'Jatah 2x revisi gratis', 'Langsung bisa uji coba pilah biaya']
    mono = 'Rp2.000.000'
  } else if (goal === 'brief') {
    title = 'Rapikan Permintaan'
    lines = ['Ide singkat diubah jadi tahapan kerja yang rapi', 'Klien dan freelancer sepakat sebelum mulai']
    mono = 'Tahap 1 → 2 → 3'
  } else if (goal === 'tarif') {
    title = 'Daftar Harga Tambahan'
    lines = [`Halaman admin: ${formatRupiah(rates.dasborAdmin)}`, `Bayar online: ${formatRupiah(rates.pembayaranOnline)}`]
    mono = formatRupiah(rates.dasborAdmin + rates.pembayaranOnline)
  } else if (goal === 'pengamat') {
    title = 'Pantau Kemajuan'
    lines = ['Tanya progres kapan saja', 'Jawaban jujur mengikuti catatan kerja terbaru']
    mono = 'Selalu jelas'
  } else if (goal === 'kandidat') {
    title = 'Cari Freelancer'
    lines = ['Bandingkan keahlian dan jadwal', 'Dilengkapi alasan kenapa cocok untuk proyekmu']
    mono = '2 contoh profil'
  }

  return (
    <div className={CARD_CLASS}>
      <p className="tb-mono text-[11px] font-bold text-[#7DD3E8]">YANG AKAN KAMU COBA</p>
      <h3 className="mt-2 text-[20px] leading-tight font-bold tracking-[-0.02em] text-white">{title}</h3>
      <ul className="mt-3 space-y-1.5 text-[13px] text-[#CBE1F2]">
        {lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      {mono && (
        <p className="tb-mono mt-5 rounded-2xl bg-[#0D2C54] px-4 py-3 text-[20px] font-extrabold text-white">
          {mono}
        </p>
      )}
    </div>
  )
}

function SanitizerCard() {
  const paused = useAmbientPaused()
  const reduceMotion = useReducedMotion()
  const progress = useMotionValue(0)
  const clip = useTransform(progress, (value) => `inset(0 ${100 - value * 100}% 0 0)`)
  const lineLeft = useTransform(progress, (value) => `${value * 100}%`)

  useEffect(() => {
    if (reduceMotion) {
      progress.set(1)
      return
    }
    if (paused) return
    const controls = animate(progress, [0, 1, 1, 0], {
      duration: 6,
      times: [0, 0.45, 0.7, 1],
      ease: 'linear',
      repeat: Infinity,
    })
    return () => controls.stop()
  }, [paused, reduceMotion, progress])

  return (
    <div className={CARD_CLASS}>
      <p className="tb-mono text-[11px] font-bold text-[#7DD3E8]">PRIVASI TETAP TERJAGA</p>
      <div className="relative mt-4 overflow-hidden rounded-2xl bg-[#04122A] px-4 py-5">
        <p className="tb-mono text-[13px] leading-relaxed text-[#FFB4A0]">
          Rina Putri • rina@contoh.id
        </p>
        <motion.p
          style={{ clipPath: clip }}
          className="tb-mono absolute inset-0 bg-[#04122A] px-4 py-5 text-[13px] leading-relaxed text-[#6EE7B7]"
        >
          Pengguna #01 • [Disembunyikan]
        </motion.p>
        <motion.span
          aria-hidden="true"
          style={{ left: lineLeft }}
          className="absolute top-0 bottom-0 w-0.5 bg-[#4FD1E5] shadow-[0_0_12px_rgba(79,209,229,0.9)]"
        />
      </div>
      <div className="mt-4 flex justify-between text-[11px] text-[#9CC0DB]">
        <span>Data asli (contoh)</span>
        <span>Yang diterima AI</span>
      </div>
      <p className="mt-4 text-[12.5px] leading-relaxed text-[#CBE1F2]">
        Nama asli dan email kamu disembunyikan otomatis sebelum teks dibaca oleh AI.
      </p>
    </div>
  )
}

export function OnboardingPreviewStage({ step, role, goal, rates }: OnboardingPreviewStageProps) {
  const cardKey = step === 0 ? `role-${role ?? 'none'}` : step === 1 ? `goal-${goal ?? 'none'}` : 'privacy'

  return (
    <aside
      aria-label="Pratinjau visual langkah onboarding"
      className="tb-on-dark relative isolate hidden flex-col justify-between overflow-hidden p-10 text-white lg:flex"
    >
      <OceanBackdrop
        variant="abyss"
        imageSrc="/assets/ocean/onboarding-horizon.webp"
        imageClassName="inset-0 h-full w-full opacity-45"
      />

      <TrustBridgeLogo tone="light" />

      <div className="flex flex-1 items-center justify-center py-8">
        <AnimatePresence mode="wait">
          <motion.div
            key={cardKey}
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.98 }}
            transition={{ duration: 0.4, ease: OCEAN_EASE }}
            className="flex w-full justify-center"
          >
            {step === 0 && (role === 'klien' ? <ClientPreview /> : <FreelancerPreview />)}
            {step === 1 && <GoalPreview goal={goal} rates={rates} />}
            {step === 2 && <SanitizerCard />}
          </motion.div>
        </AnimatePresence>
      </div>

      <ol className="relative z-10 flex items-center gap-5">
        {STEP_META.map((item, index) => {
          const active = index === step
          return (
            <li key={item.code} className="relative pb-2">
              <span
                className={`tb-mono text-[12px] font-bold transition-colors ${
                  active ? 'text-white' : 'text-[#7FA3BF]'
                }`}
              >
                {item.code} {item.label}
              </span>
              {active && (
                <motion.span
                  layoutId="stage-step-underline"
                  transition={{ duration: 0.4, ease: OCEAN_EASE }}
                  className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-[#4FD1E5]"
                />
              )}
            </li>
          )
        })}
      </ol>

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-24 overflow-hidden opacity-40"
      >
        <svg
          viewBox="0 0 2880 110"
          preserveAspectRatio="none"
          className="tb-wave-roll-back absolute inset-0 h-full w-[200%] max-w-none"
        >
          <path
            d="M0 54 c180 -26 540 26 720 0 c180 -26 540 26 720 0 c180 -26 540 26 720 0 c180 -26 540 26 720 0 V110 H0 Z"
            fill="#0096B4"
            fillOpacity="0.35"
          />
        </svg>
        <svg
          viewBox="0 0 2880 110"
          preserveAspectRatio="none"
          className="tb-wave-roll-mid absolute inset-0 h-full w-[200%] max-w-none"
        >
          <path
            d="M0 70 c180 20 540 -20 720 0 c180 20 540 -20 720 0 c180 20 540 -20 720 0 c180 20 540 -20 720 0 V110 H0 Z"
            fill="#4FD1E5"
            fillOpacity="0.22"
          />
        </svg>
      </div>
    </aside>
  )
}
