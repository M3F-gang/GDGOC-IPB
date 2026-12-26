import {
  ClipboardCheck,
  LayoutDashboard,
  MessageSquareWarning,
  ScanSearch,
  ShieldCheck,
  X,
  type LucideIcon,
} from 'lucide-react'
import { OceanWaveAccent } from '@/components/admin/OceanWaveAccent'
import type { AdminModuleId } from '@/types/admin'

interface NavItem {
  id: AdminModuleId
  label: string
  icon: LucideIcon
}

const NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'Ringkasan', icon: LayoutDashboard },
  { id: 'ai-observability', label: 'Log AI', icon: ScanSearch },
  { id: 'disputes', label: 'Beda Pendapat', icon: MessageSquareWarning },
  { id: 'audit', label: 'Proyek & Audit', icon: ShieldCheck },
  { id: 'benchmark', label: 'Rencana Uji', icon: ClipboardCheck },
]

interface AdminSidebarProps {
  activeModule: AdminModuleId
  onSelectModule: (moduleId: AdminModuleId) => void
  activeAiFlagCount: number
  openDisputeCount: number
  mobileOpen: boolean
  onCloseMobile: () => void
}

function SidebarContent({
  activeModule,
  onSelectModule,
  activeAiFlagCount,
  openDisputeCount,
  onCloseMobile,
  isMobile,
}: AdminSidebarProps & { isMobile: boolean }) {
  return (
    <div className="tb-admin-dark relative flex h-full flex-col overflow-hidden bg-[#071E3D] text-white">
      <div className="flex h-14 items-center justify-between border-b border-[#163A66] px-4">
        <div className="flex items-center gap-2.5">
          <div className="grid size-8 shrink-0 place-items-center rounded-lg border border-[#1E5384] bg-[#0D2C54]">
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="size-4 text-[#4FD1E5]"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M3 16c2.2-2.2 4.4-2.2 6.6 0s4.4 2.2 6.6 0 4.4-2.2 4.8-1.6" />
              <path d="M4 11c2.5-3.2 5.3-4.8 8-4.8s5.5 1.6 8 4.8" />
            </svg>
          </div>
          <div className="min-w-0">
            <p className="truncate text-[14px] font-bold tracking-tight text-white">
              TrustBridge
            </p>
            <p className="font-mono-tb truncate text-[10px] text-[#8EC5DF]">
              Admin
            </p>
          </div>
        </div>
        {isMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Tutup menu navigasi"
            className="grid min-h-[44px] min-w-[44px] place-items-center rounded-lg text-[#BFD7EA] hover:bg-[#0D2C54] hover:text-white"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        )}
      </div>

      <nav aria-label="Navigasi admin" className="relative z-10 flex-1 space-y-1 px-3 py-4">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon
          const active = activeModule === item.id
          const badgeCount =
            item.id === 'ai-observability'
              ? activeAiFlagCount
              : item.id === 'disputes'
                ? openDisputeCount
                : 0
          const badgeLabel =
            item.id === 'ai-observability'
              ? `${badgeCount} log AI perlu ditinjau`
              : `${badgeCount} beda pendapat terbuka`

          return (
            <button
              key={item.id}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => {
                onSelectModule(item.id)
                if (isMobile) onCloseMobile()
              }}
              className={`flex min-h-[42px] w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-[13px] font-medium transition-colors ${
                active
                  ? 'bg-[#0D2C54] font-semibold text-white'
                  : 'text-[#C2D8EC] hover:bg-[#0D2C54]/60 hover:text-white'
              }`}
            >
              <Icon
                aria-hidden="true"
                className={`size-4 shrink-0 ${active ? 'text-[#4FD1E5]' : 'text-[#89AECB]'}`}
              />
              <span className="flex-1 truncate">{item.label}</span>
              {badgeCount > 0 && (
                <span
                  aria-label={badgeLabel}
                  className={`font-mono-tb inline-flex min-w-[20px] items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                    item.id === 'ai-observability'
                      ? 'bg-[#63261A] text-[#FFD8CE]'
                      : 'bg-[#4E3510] text-[#FDE68A]'
                  }`}
                >
                  {badgeCount}
                </span>
              )}
            </button>
          )
        })}
      </nav>

      <div className="relative z-10 border-t border-[#163A66] px-4 py-3.5 text-[11px] text-[#9BBCD7]">
        <p className="font-semibold text-white">Mode Demo • Tanpa Login</p>
        <p className="mt-0.5 text-[#8FB2CE]">Data fiktif &amp; simulasi</p>
      </div>

      <OceanWaveAccent />
    </div>
  )
}

export function AdminSidebar(props: AdminSidebarProps) {
  return (
    <>
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-40 lg:block lg:w-[228px]">
        <SidebarContent {...props} isMobile={false} />
      </aside>

      {props.mobileOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Menu navigasi admin"
        >
          <button
            type="button"
            aria-label="Tutup latar menu navigasi"
            onClick={props.onCloseMobile}
            className="absolute inset-0 bg-[#071E3D]/60"
          />
          <aside className="relative h-full w-[248px] max-w-[85vw] shadow-xl">
            <SidebarContent {...props} isMobile={true} />
          </aside>
        </div>
      )}
    </>
  )
}
