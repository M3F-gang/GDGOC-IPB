import { MotionConfig, motion } from 'framer-motion'
import { ArrowRight, Calculator, ShieldCheck, Unlock } from 'lucide-react'
import { Link } from 'react-router-dom'
import { AgentBentoGrid } from '@/components/home/AgentBentoGrid'
import { BeforeAfterComparison } from '@/components/home/BeforeAfterComparison'
import { FloatingNavbar } from '@/components/home/FloatingNavbar'
import { HeroInteractiveSandbox } from '@/components/home/HeroInteractiveSandbox'
import { OceanSiteFooter, RoleEntryFooter } from '@/components/home/RoleEntryFooter'
import { SonarWorkflowSection } from '@/components/home/SonarWorkflowSection'
import { AmbientMotionProvider } from '@/components/ocean/AmbientMotionProvider'
import { DepthScrollIndicator } from '@/components/ocean/DepthScrollIndicator'
import { OceanBackdrop } from '@/components/ocean/OceanBackdrop'
import { ParallaxWaveDivider } from '@/components/ocean/ParallaxWaveDivider'
import { fadeUp, staggerContainer } from '@/lib/ocean-motion'
import { useOceanPage } from '@/lib/use-ocean-page'
import '@/styles/ocean.css'

const TRUST_POINTS = [
  { icon: Unlock, label: 'Bisa dicoba tanpa daftar akun' },
  { icon: Calculator, label: 'Hitungan biaya transparan' },
  { icon: ShieldCheck, label: 'Keputusan tetap di tanganmu' },
]

export function HomeLanding() {
  useOceanPage('TrustBridge | Tenang di setiap kesepakatan')

  return (
    <MotionConfig reducedMotion="user">
      <AmbientMotionProvider className="tb-ocean">
        <FloatingNavbar />
        <DepthScrollIndicator />

        <main>
          <section className="relative isolate overflow-hidden pt-28 pb-32 lg:pt-32 lg:pb-36">
            <OceanBackdrop
              variant="surface"
              imageSrc="/assets/ocean/hero-ocean-surface.webp"
              priority
              imageClassName="top-0 right-0 h-[88%] w-full object-cover opacity-70 lg:w-[62%]"
              imageMask="linear-gradient(to left, black 22%, transparent 92%)"
            />

            <div className="mx-auto grid max-w-[1200px] items-center gap-12 px-4 sm:px-6 lg:grid-cols-[minmax(0,1.02fr)_minmax(0,0.98fr)] lg:gap-14">
              <motion.div
                variants={staggerContainer}
                initial="hidden"
                animate="visible"
                className="space-y-6"
              >
                <motion.p
                  variants={fadeUp}
                  className="inline-flex items-center gap-2.5 rounded-full border border-[#BCE0EC] bg-white/80 px-3.5 py-1.5 text-[12px] font-semibold text-[#0B2545]"
                >
                  <span className="relative flex size-2">
                    <span className="tb-ping absolute inset-0 rounded-full bg-[#0096B4]" />
                    <span className="relative size-2 rounded-full bg-[#0096B4]" />
                  </span>
                  Tech League 2026 • Simulasi Perantara Proyek Website
                </motion.p>

                <motion.h1
                  variants={fadeUp}
                  className="text-[40px] leading-[1.08] font-extrabold tracking-[-0.03em] text-[#071E3D] sm:text-[48px] lg:text-[54px]"
                >
                  Tenang di Setiap Kesepakatan.{' '}
                  <span className="text-[#006B82]">Jelas di Setiap Revisi.</span>
                </motion.h1>

                <motion.p
                  variants={fadeUp}
                  className="max-w-[520px] text-[16px] leading-relaxed text-[#4B6584]"
                >
                  TrustBridge membantu memisahkan mana revisi gratis dan mana fitur tambahan sebelum dikerjakan. Semua persetujuan dan pembayaran simulasi tetap di tangan manusia.
                </motion.p>

                <motion.div variants={fadeUp} className="flex flex-wrap items-center gap-3">
                  <Link
                    to="/onboarding"
                    className="group inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#134074] px-6 py-3 text-[14px] font-bold text-white transition-colors hover:bg-[#1D4E89]"
                  >
                    Mulai Panduan Singkat
                    <ArrowRight
                      className="size-4 transition-transform group-hover:translate-x-1"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  </Link>
                  <Link
                    to="/pelanggan"
                    className="inline-flex min-h-[48px] items-center rounded-xl border border-[#C6DCE6] bg-white/70 px-5 py-3 text-[14px] font-semibold text-[#0B2545] transition-colors hover:border-[#0096B4] hover:bg-white"
                  >
                    Langsung Coba Demo →
                  </Link>
                </motion.div>

                <motion.ul
                  variants={fadeUp}
                  className="flex flex-wrap gap-x-5 gap-y-2 border-t border-[#D2E6EE] pt-5"
                >
                  {TRUST_POINTS.map((point) => (
                    <li
                      key={point.label}
                      className="flex items-center gap-1.5 text-[12.5px] font-medium text-[#4B6584]"
                    >
                      <point.icon className="size-4 text-[#006B82]" strokeWidth={1.75} aria-hidden="true" />
                      {point.label}
                    </li>
                  ))}
                </motion.ul>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, delay: 0.25, ease: [0.22, 1, 0.36, 1] }}
              >
                <HeroInteractiveSandbox />
              </motion.div>
            </div>

            <ParallaxWaveDivider fill="#F8FCFE" className="absolute inset-x-0 bottom-0" />
          </section>

          <BeforeAfterComparison />
          <AgentBentoGrid />

          <ParallaxWaveDivider
            fill="#071E3D"
            backA="rgba(13,44,84,0.45)"
            backB="rgba(0,150,180,0.25)"
            backgroundColor="#F0F7FA"
          />
          <SonarWorkflowSection />
          <ParallaxWaveDivider
            fill="#F0F7FA"
            backA="rgba(0,150,180,0.2)"
            backB="rgba(13,44,84,0.5)"
            backgroundColor="#071E3D"
          />

          <RoleEntryFooter />
          <ParallaxWaveDivider
            fill="#071E3D"
            backA="rgba(0,150,180,0.2)"
            backB="rgba(13,44,84,0.45)"
            backgroundColor="#F0F7FA"
          />
        </main>

        <OceanSiteFooter />
      </AmbientMotionProvider>
    </MotionConfig>
  )
}
