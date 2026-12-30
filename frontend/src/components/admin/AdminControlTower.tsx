import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react'
import { AdminSidebar } from '@/components/admin/AdminSidebar'
import { AdminTopbar } from '@/components/admin/AdminTopbar'
import { RunLog } from './RunLog'
import { AiObservabilityTab } from '@/components/admin/AiObservabilityTab'
import { AuthorizationAuditTab } from '@/components/admin/AuthorizationAuditTab'
import { BenchmarkTab } from '@/components/admin/BenchmarkTab'
import { DisputeCenterTab } from '@/components/admin/DisputeCenterTab'
import { LiveDisputes } from '@/components/admin/LiveDisputes'
import { OverviewTab } from '@/components/admin/OverviewTab'
import { ToolCallInspectorDrawer } from '@/components/admin/ToolCallInspectorDrawer'
import {
  INITIAL_AI_ANALYSES,
  INITIAL_DISPUTE_TICKETS,
  PROJECT_AUDIT_RECORDS,
} from '@/data/admin-mock'
import {
  DISPUTE_STATUS_OPTIONS,
  isAiFlagActive,
  isDisputeOpen,
} from '@/lib/admin-format'
import type {
  AdminModuleId,
  AiAnalysisItem,
  DisputeStatus,
  DisputeTicket,
  ToastNotice,
} from '@/types/admin'
import '@/styles/admin.css'

const MODULE_TITLES: Record<AdminModuleId, string> = {
  overview: 'Ringkasan',
  'ai-observability': 'Log AI',
  disputes: 'Beda Pendapat',
  audit: 'Proyek & Audit',
  benchmark: 'Rencana Uji',
}

export function AdminControlTower() {
  const [activeModule, setActiveModule] = useState<AdminModuleId>('ai-observability')
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const [analyses, setAnalyses] = useState<AiAnalysisItem[]>(INITIAL_AI_ANALYSES)
  const [inspectedId, setInspectedId] = useState<string | null>(null)

  const [tickets, setTickets] = useState<DisputeTicket[]>(INITIAL_DISPUTE_TICKETS)
  const [activeTicketId, setActiveTicketId] = useState<string>(
    INITIAL_DISPUTE_TICKETS[0]?.id ?? 'DSP-001',
  )

  const [toasts, setToasts] = useState<ToastNotice[]>([])
  const toastSeqRef = useRef(0)
  const updateSeqRef = useRef(0)
  const lastTriggerRef = useRef<HTMLElement | null>(null)

  useLayoutEffect(() => {
    const previousTitle = document.title
    document.title = 'Admin | TrustBridge'
    document.documentElement.classList.add('tb-admin-active')
    return () => {
      document.title = previousTitle
      document.documentElement.classList.remove('tb-admin-active')
    }
  }, [])

  const pushToast = useCallback(
    (message: string, tone: ToastNotice['tone'] = 'success') => {
      toastSeqRef.current += 1
      const id = toastSeqRef.current
      setToasts((prev) => [...prev.slice(-1), { id, message, tone }])
    },
    [],
  )

  useEffect(() => {
    if (toasts.length === 0) return
    const oldestId = toasts[0].id
    const timer = window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== oldestId))
    }, 3400)
    return () => window.clearTimeout(timer)
  }, [toasts])

  const activeAiFlagCount = useMemo(
    () => analyses.filter((item) => isAiFlagActive(item.status)).length,
    [analyses],
  )

  const openDisputeCount = useMemo(
    () => tickets.filter((ticket) => isDisputeOpen(ticket.status)).length,
    [tickets],
  )

  const totalEscrowHeldIdr = useMemo(
    () => PROJECT_AUDIT_RECORDS.reduce((sum, item) => sum + item.escrowHeldIdr, 0),
    [],
  )

  const inspectedAnalysis = useMemo(
    () => analyses.find((item) => item.id === inspectedId) ?? null,
    [analyses, inspectedId],
  )

  const handleOpenInspector = useCallback(
    (analysisId: string, triggerElement: HTMLElement | null) => {
      lastTriggerRef.current = triggerElement
      setInspectedId(analysisId)
    },
    [],
  )

  const handleCloseInspector = useCallback(() => {
    setInspectedId(null)
    window.setTimeout(() => {
      lastTriggerRef.current?.focus()
    }, 0)
  }, [])

  const handleMarkReviewed = useCallback(
    (analysisId: string) => {
      setAnalyses((prev) =>
        prev.map((item) =>
          item.id === analysisId ? { ...item, status: 'sudah_ditinjau' } : item,
        ),
      )
      pushToast(`${analysisId} ditandai sudah ditinjau (state simulasi).`, 'success')
    },
    [pushToast],
  )

  const handleBringToDiscussion = useCallback(
    (analysisId: string) => {
      const target = analyses.find((item) => item.id === analysisId)
      if (!target) return

      setAnalyses((prev) =>
        prev.map((item) =>
          item.id === analysisId ? { ...item, status: 'dieskalasi_mediasi' } : item,
        ),
      )

      const existing = tickets.find(
        (ticket) =>
          ticket.sourceAnalysisId === analysisId ||
          ticket.projectId === target.projectId,
      )

      if (existing) {
        setActiveTicketId(existing.id)
      } else {
        updateSeqRef.current += 1
        const newTicketId = `DSP-${String(tickets.length + 1).padStart(3, '0')}`
        const stamp = `26 Des 2026 • Revisi #${updateSeqRef.current}`
        const newTicket: DisputeTicket = {
          id: newTicketId,
          projectId: target.projectId,
          projectTitle: target.projectName,
          clientInternalId: target.userInternalId,
          freelancerInternalId: 'USR-F01',
          status: 'menunggu_tinjauan',
          disputedValueIdr: target.projectValueIdr,
          sourceAnalysisId: target.id,
          lockedClauses: [
            {
              id: 'K-01',
              title: 'Kesepakatan Aktif',
              summary: 'Dibawa dari log AI untuk ditinjau bersama oleh peninjau manusia.',
            },
          ],
          evidenceLinks: [
            {
              id: `EV-${target.id}`,
              label: `Log tersamar ${target.id} (fiktif)`,
              uploadedBy: 'Sistem',
            },
          ],
          versionDiff: {
            fromVersion: 'v1.0',
            toVersion: 'Klarifikasi',
            rows: [
              {
                field: 'Status',
                previousValue: 'Analisis AI',
                proposedValue: 'Tinjauan dua pihak',
                status: 'changed',
              },
            ],
          },
          clientClaim: 'Menunggu penjelasan klien.',
          freelancerClaim: 'Menunggu tanggapan freelancer.',
          chronology: [
            {
              id: `CHR-${target.id}`,
              dateLabel: '26 Des',
              summary: `${target.id} dibawa ke Beda Pendapat.`,
            },
          ],
          mediatorNote: '',
          updatedAt: stamp,
        }
        setTickets((prev) => [newTicket, ...prev])
        setActiveTicketId(newTicketId)
      }

      setInspectedId(null)
      setActiveModule('disputes')
      pushToast(`${analysisId} dibawa ke Beda Pendapat (state simulasi).`, 'warning')
    },
    [analyses, pushToast, tickets],
  )

  const handleUpdateDispute = useCallback(
    (ticketId: string, status: DisputeStatus, mediatorNote: string) => {
      updateSeqRef.current += 1
      const stamp = `26 Des 2026 • Revisi #${updateSeqRef.current}`
      const statusLabel =
        DISPUTE_STATUS_OPTIONS.find((item) => item.value === status)?.label ?? status

      setTickets((prev) =>
        prev.map((ticket) =>
          ticket.id === ticketId
            ? { ...ticket, status, mediatorNote, updatedAt: stamp }
            : ticket,
        ),
      )

      pushToast(
        `${ticketId} diperbarui ke "${statusLabel}" (state simulasi).`,
        'success',
      )
    },
    [pushToast],
  )

  return (
    <div className="tb-admin">
      <AdminSidebar
        activeModule={activeModule}
        onSelectModule={setActiveModule}
        activeAiFlagCount={activeAiFlagCount}
        openDisputeCount={openDisputeCount}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-h-svh flex-col lg:pl-[228px]">
        <AdminTopbar
          activeModuleTitle={MODULE_TITLES[activeModule]}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 sm:px-6">
          {activeModule === 'overview' && (
            <OverviewTab
              analyses={analyses}
              openDisputeCount={openDisputeCount}
              totalEscrowHeldIdr={totalEscrowHeldIdr}
            />
          )}
          {activeModule === 'ai-observability' && (
            <><RunLog/><details className="mt-6"><summary>Contoh analisis simulasi</summary><AiObservabilityTab
              analyses={analyses}
              selectedAnalysisId={inspectedId}
              onInspectAnalysis={handleOpenInspector}
            /></details></>
          )}
          {activeModule === 'disputes' && (
            <><LiveDisputes /><details><summary>Contoh tampilan sengketa (data demo)</summary>
            <DisputeCenterTab
              tickets={tickets}
              activeTicketId={activeTicketId}
              onSelectTicket={setActiveTicketId}
              onUpdateTicket={handleUpdateDispute}
              onNotify={pushToast}
            />
            </details></>
          )}
          {activeModule === 'audit' && <AuthorizationAuditTab />}
          {activeModule === 'benchmark' && <BenchmarkTab />}
        </main>

        <footer className="border-t border-[#DCEBF1] px-4 py-3 text-[11px] text-[#4B6584] sm:px-6">
          <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-2">
            <span>TrustBridge • Admin Simulasi</span>
            <span>Log AI dan sengketa proyek tersimpan di server.</span>
          </div>
        </footer>
      </div>

      <ToolCallInspectorDrawer
        analysis={inspectedAnalysis}
        onClose={handleCloseInspector}
        onMarkReviewed={handleMarkReviewed}
        onBringToDiscussion={handleBringToDiscussion}
      />

      {toasts.length > 0 && (
        <div
          aria-live="polite"
          aria-atomic="false"
          className="fixed right-4 bottom-4 z-[60] flex w-[calc(100%-2rem)] max-w-[340px] flex-col gap-2"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              role="status"
              className={`flex items-start gap-2 rounded-lg border px-3.5 py-2.5 text-[12px] font-medium shadow-lg ${
                toast.tone === 'success'
                  ? 'border-[#10B981]/50 bg-[#071E3D] text-white'
                  : toast.tone === 'warning'
                    ? 'border-[#F59E0B]/60 bg-[#4A320F] text-[#FEF3C7]'
                    : 'border-[#0096B4]/50 bg-[#0D2C54] text-white'
              }`}
            >
              {toast.tone === 'success' ? (
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#34D399]" aria-hidden="true" />
              ) : toast.tone === 'warning' ? (
                <AlertTriangle className="mt-0.5 size-4 shrink-0 text-[#FCD34D]" aria-hidden="true" />
              ) : (
                <Info className="mt-0.5 size-4 shrink-0 text-[#7DD3E8]" aria-hidden="true" />
              )}
              <span className="flex-1 leading-snug">{toast.message}</span>
              <button
                type="button"
                aria-label="Tutup notifikasi"
                onClick={() =>
                  setToasts((prev) => prev.filter((item) => item.id !== toast.id))
                }
                className="shrink-0 rounded p-0.5 text-white/75 hover:text-white"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
