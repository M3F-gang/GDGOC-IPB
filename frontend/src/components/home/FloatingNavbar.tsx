import { useState } from 'react'
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from 'framer-motion'
import { Menu, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { TrustBridgeLogo } from '@/components/brand/TrustBridgeLogo'
import { OCEAN_EASE } from '@/lib/ocean-motion'

const LINKS = [
  { href: '#masalah', label: 'Masalah' },
  { href: '#agen', label: 'Cara Bantu' },
  { href: '#alur', label: 'Cara Kerja' },
]

export function FloatingNavbar() {
  const { scrollY } = useScroll()
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)

  useMotionValueEvent(scrollY, 'change', (value) => setScrolled(value > 24))

  const solid = scrolled || open

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 border-b transition-all duration-300 ${
        solid
          ? 'border-[#D2E6EE]/70 bg-white/80 shadow-sm backdrop-blur-xl'
          : 'border-transparent bg-transparent'
      }`}
    >
      <div className="mx-auto flex h-[68px] max-w-[1200px] items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-3">
          <Link to="/" aria-label="TrustBridge, kembali ke beranda">
            <TrustBridgeLogo />
          </Link>
          <span className="hidden items-center rounded-full border border-[#FCD34D] bg-[#FFFBEB] px-2.5 py-0.5 text-[10px] font-bold tracking-wide text-[#B45309] xl:inline-flex">
            MODE SIMULASI
          </span>
        </div>

        <nav aria-label="Navigasi utama" className="hidden items-center gap-7 lg:flex">
          {LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="text-[13px] font-semibold text-[#4B6584] transition-colors hover:text-[#0B2545]"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          <Link
            to="/admin"
            className="px-2.5 py-2 text-[12px] font-semibold text-[#4B6584] transition-colors hover:text-[#0B2545]"
          >
            Admin
          </Link>
          <Link
            to="/pelanggan"
            className="inline-flex min-h-[40px] items-center rounded-xl border border-[#C6DCE6] bg-white/70 px-4 py-2 text-[13px] font-semibold text-[#0B2545] transition-colors hover:border-[#0096B4] hover:bg-white"
          >
            Coba Demo
          </Link>
          <Link
            to="/onboarding"
            className="inline-flex min-h-[40px] items-center rounded-xl bg-[#134074] px-4 py-2 text-[13px] font-bold text-white transition-colors hover:bg-[#1D4E89]"
          >
            Mulai Panduan
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          aria-label={open ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
          className="grid min-h-[44px] min-w-[44px] place-items-center rounded-xl border border-[#D2E6EE] bg-white/80 text-[#0B2545] lg:hidden"
        >
          {open ? (
            <X className="size-5" strokeWidth={1.75} aria-hidden="true" />
          ) : (
            <Menu className="size-5" strokeWidth={1.75} aria-hidden="true" />
          )}
        </button>
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.3, ease: OCEAN_EASE }}
            className="overflow-hidden lg:hidden"
          >
            <nav aria-label="Navigasi seluler" className="flex flex-col gap-1 px-4 pt-1 pb-4">
              <span className="mb-1 inline-flex w-fit items-center rounded-full border border-[#FCD34D] bg-[#FFFBEB] px-2.5 py-0.5 text-[10px] font-bold tracking-wide text-[#B45309]">
                MODE SIMULASI
              </span>
              {LINKS.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className="flex min-h-[44px] items-center rounded-lg px-3 text-[14px] font-semibold text-[#0B2545] hover:bg-[#F0F7FA]"
                >
                  {item.label}
                </a>
              ))}
              <Link
                to="/admin"
                className="flex min-h-[44px] items-center rounded-lg px-3 text-[14px] font-semibold text-[#4B6584] hover:bg-[#F0F7FA]"
              >
                Admin
              </Link>
              <div className="mt-2 grid gap-2">
                <Link
                  to="/pelanggan"
                  className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[#C6DCE6] bg-white px-4 text-[14px] font-semibold text-[#0B2545]"
                >
                  Coba Demo
                </Link>
                <Link
                  to="/onboarding"
                  className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#134074] px-4 text-[14px] font-bold text-white"
                >
                  Mulai Panduan
                </Link>
              </div>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  )
}
