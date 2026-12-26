import { motion } from 'framer-motion'
import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { TrustBridgeLogo } from '@/components/brand/TrustBridgeLogo'
import { AmbientMotionToggle } from '@/components/ocean/AmbientMotionProvider'
import { fadeUp, staggerContainer, viewportOnce } from '@/lib/ocean-motion'

const ROLE_CARDS = [
  {
    to: '/onboarding?role=freelancer',
    title: 'Masuk sebagai Freelancer (Demo)',
    desc: 'Analisis permintaan klien, atur tarif, dan susun draf penawaran.',
    tag: 'Pengembang Web',
  },
  {
    to: '/onboarding?role=klien',
    title: 'Masuk sebagai Klien (Demo)',
    desc: 'Pantau progres dari catatan kerja dan setujui perubahan dengan jelas.',
    tag: 'Pemilik Proyek',
  },
]

export function RoleEntryFooter() {
  return (
    <>
      <section id="mulai" className="relative scroll-mt-20 bg-[#F0F7FA] pt-16 pb-14 lg:pt-20">
        <div className="mx-auto max-w-[1000px] px-4 sm:px-6">
          <motion.div
            variants={staggerContainer}
            initial="hidden"
            whileInView="visible"
            viewport={viewportOnce}
            className="text-center"
          >
            <motion.p
              variants={fadeUp}
              className="tb-mono text-[12px] font-bold tracking-wider text-[#006B82] uppercase"
            >
              Kembali ke permukaan
            </motion.p>
            <motion.h2
              variants={fadeUp}
              className="mt-2 text-[30px] leading-[1.1] font-extrabold tracking-[-0.03em] text-[#0B2545] sm:text-[40px]"
            >
              Pilih peranmu untuk mulai mencoba.
            </motion.h2>
            <motion.p variants={fadeUp} className="mx-auto mt-3 max-w-[520px] text-[15px] text-[#4B6584]">
              Tanpa daftar akun dan tanpa uang sungguhan. Panduan singkat tiga langkah langsung menyesuaikan demo untukmu.
            </motion.p>
          </motion.div>

          <motion.div
            variants={staggerContainer}
            initial="hidden"
            whileInView="visible"
            viewport={viewportOnce}
            className="mt-10 grid gap-4 md:grid-cols-2"
          >
            {ROLE_CARDS.map((card) => (
              <motion.div key={card.to} variants={fadeUp}>
                <Link
                  to={card.to}
                  className="group flex h-full flex-col justify-between rounded-3xl border border-[#D2E6EE] bg-white p-7 transition-all hover:-translate-y-0.5 hover:border-[#0096B4] hover:shadow-[0_24px_48px_-32px_rgba(7,30,61,0.45)]"
                >
                  <div>
                    <span className="tb-mono rounded-full border border-[#BCE0EC] bg-[#E8F5FA] px-2.5 py-0.5 text-[11px] font-bold text-[#006B82]">
                      {card.tag}
                    </span>
                    <h3 className="mt-4 text-[22px] leading-tight font-bold tracking-[-0.02em] text-[#0B2545]">
                      {card.title}
                    </h3>
                    <p className="mt-2 text-[14px] text-[#4B6584]">{card.desc}</p>
                  </div>
                  <span className="mt-6 inline-flex items-center gap-2 text-[14px] font-bold text-[#134074]">
                    Mulai onboarding
                    <ArrowRight
                      className="size-4 transition-transform group-hover:translate-x-1"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  </span>
                </Link>
              </motion.div>
            ))}
          </motion.div>

          <p className="mt-6 text-center text-[13px] text-[#4B6584]">
            Operator platform?{' '}
            <Link
              to="/admin"
              className="font-semibold text-[#134074] underline decoration-[#134074]/40 underline-offset-4 hover:text-[#0B2545]"
            >
              Buka Control Tower Admin
            </Link>
          </p>
        </div>
      </section>
    </>
  )
}

export function OceanSiteFooter() {
  return (
    <footer className="tb-on-dark bg-[#071E3D] text-white">
      <div className="mx-auto flex max-w-[1100px] flex-col gap-8 px-4 py-12 sm:px-6 md:flex-row md:items-start md:justify-between">
        <div className="max-w-[460px]">
          <TrustBridgeLogo tone="light" />
          <p className="mt-4 text-[13px] leading-relaxed text-[#9CC0DB]">
            Prototipe Tech League 2026 (GDGoC IPB University). Seluruh data bersifat fiktif dan pembayaran hanya simulasi. Tidak ada dana nyata yang ditampung.
          </p>
        </div>

        <div className="flex flex-col items-start gap-3 md:items-end">
          <nav aria-label="Tautan footer" className="flex flex-wrap gap-x-5 gap-y-2 text-[13px]">
            <Link to="/onboarding" className="font-semibold text-[#BAE6FD] hover:text-white">
              Onboarding
            </Link>
            <Link to="/pelanggan" className="font-semibold text-[#BAE6FD] hover:text-white">
              Workspace Klien
            </Link>
            <Link to="/freelancer" className="font-semibold text-[#BAE6FD] hover:text-white">
              Workspace Freelancer
            </Link>
            <Link to="/admin" className="font-semibold text-[#BAE6FD] hover:text-white">
              Admin
            </Link>
            <Link to="/kredit-aset" className="font-semibold text-[#BAE6FD] hover:text-white">
              Kredit aset
            </Link>
          </nav>
          <AmbientMotionToggle tone="dark" />
        </div>
      </div>
    </footer>
  )
}
