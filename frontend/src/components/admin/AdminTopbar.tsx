import { ArrowLeft, Menu } from 'lucide-react'
import { Link } from 'react-router-dom'

interface AdminTopbarProps {
  activeModuleTitle: string
  onOpenMobileMenu: () => void
}

export function AdminTopbar({ activeModuleTitle, onOpenMobileMenu }: AdminTopbarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[#DCEBF1] bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-[1280px] items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Buka menu navigasi"
            className="grid min-h-[44px] min-w-[44px] shrink-0 place-items-center rounded-lg border border-[#DCEBF1] bg-white text-[#0B2545] hover:bg-[#E0F2F7] lg:hidden"
          >
            <Menu className="size-4" aria-hidden="true" />
          </button>

          <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-[12px] text-[#4B6584]">
            <span className="font-semibold text-[#0B2545]">TrustBridge</span>
            <span aria-hidden="true">/</span>
            <span className="hidden sm:inline">Admin</span>
            <span aria-hidden="true" className="hidden sm:inline">/</span>
            <span className="truncate font-semibold text-[#006B82]">{activeModuleTitle}</span>
          </nav>
        </div>

        <div className="flex shrink-0 items-center gap-2.5">
          <span className="hidden items-center gap-1.5 text-[11px] font-medium text-[#4B6584] md:inline-flex">
            <span className="size-1.5 rounded-full bg-[#10B981]" aria-hidden="true" />
            <span>Simulasi Normal</span>
          </span>

          <span className="rounded-full border border-[#FCD34D] bg-[#FFFBEB] px-2.5 py-0.5 text-[11px] font-semibold text-[#9A470A]">
            Data Simulasi
          </span>

          <Link
            to="/"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#DCEBF1] bg-white px-3 py-1 text-[12px] font-semibold text-[#134074] transition-colors hover:bg-[#E0F2F7] sm:min-h-[34px] sm:px-2.5"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Beranda</span>
          </Link>
        </div>
      </div>
    </header>
  )
}
