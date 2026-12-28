import { useState } from 'react'
import { Lock } from 'lucide-react'
import { PROJECT_AUDIT_RECORDS, SECURITY_AUDIT_LOGS } from '@/data/admin-mock'
import { formatRupiah, getProjectApprovalBadge } from '@/lib/admin-format'
import type { AgreementVersionEvent, ProjectAuditRecord } from '@/types/admin'

type AuditSubTab = 'projects' | 'security'

function getTimelineStyle(status: AgreementVersionEvent['status']): string {
  switch (status) {
    case 'Disetujui':
      return 'border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]'
    case 'Draf':
      return 'border-[#FCD34D] bg-[#FFFBEB] text-[#9A470A]'
    case 'Digantikan':
      return 'border-[#D2E6EE] bg-[#F1F6F9] text-[#4B6584]'
  }
}

export function AuthorizationAuditTab() {
  const [subTab, setSubTab] = useState<AuditSubTab>('projects')
  const [selectedProjectId, setSelectedProjectId] = useState<string>(
    PROJECT_AUDIT_RECORDS[0]?.id ?? 'PRJ-001',
  )

  const selectedProject: ProjectAuditRecord =
    PROJECT_AUDIT_RECORDS.find((item) => item.id === selectedProjectId) ??
    PROJECT_AUDIT_RECORDS[0]

  return (
    <div className="tb-fade-in space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-bold tracking-tight text-[#0B2545]">
            Proyek &amp; Audit
          </h1>
          <p className="mt-1 text-[13px] text-[#4B6584]">
            Riwayat versi kesepakatan dan catatan akses yang ditolak.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Sub-menu proyek dan audit"
          className="inline-flex rounded-lg border border-[#D2E6EE] bg-white p-1"
        >
          <button
            type="button"
            role="tab"
            id="tab-audit-projects"
            aria-selected={subTab === 'projects'}
            aria-controls="panel-audit-projects"
            onClick={() => setSubTab('projects')}
            className={`min-h-[44px] rounded-md px-3 py-1 text-[12px] font-semibold transition-colors sm:min-h-[34px] ${
              subTab === 'projects'
                ? 'bg-[#134074] text-white'
                : 'text-[#4B6584] hover:text-[#0B2545]'
            }`}
          >
            Proyek &amp; Escrow
          </button>
          <button
            type="button"
            role="tab"
            id="tab-audit-security"
            aria-selected={subTab === 'security'}
            aria-controls="panel-audit-security"
            onClick={() => setSubTab('security')}
            className={`min-h-[44px] rounded-md px-3 py-1 text-[12px] font-semibold transition-colors sm:min-h-[34px] ${
              subTab === 'security'
                ? 'bg-[#134074] text-white'
                : 'text-[#4B6584] hover:text-[#0B2545]'
            }`}
          >
            Log Akses
          </button>
        </div>
      </div>

      {subTab === 'projects' ? (
        <div
          id="panel-audit-projects"
          role="tabpanel"
          aria-labelledby="tab-audit-projects"
          className="space-y-4"
        >
          <section aria-label="Daftar proyek" className="tb-admin-card overflow-hidden">
            <div className="tb-admin-table-scroll">
              <table className="w-full min-w-[680px] border-collapse text-left text-[13px]">
                <thead>
                  <tr className="border-b border-[#E6F0F4] bg-[#F7FBFC] text-[11px] font-semibold text-[#4B6584]">
                    <th scope="col" className="px-5 py-3">Proyek</th>
                    <th scope="col" className="px-4 py-3">Versi</th>
                    <th scope="col" className="px-4 py-3">Status</th>
                    <th scope="col" className="px-4 py-3">Nilai &amp; Escrow (Simulasi)</th>
                    <th scope="col" className="px-5 py-3">PDF Terakhir</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF4F7]">
                  {PROJECT_AUDIT_RECORDS.map((project) => {
                    const selected = project.id === selectedProject.id
                    const badge = getProjectApprovalBadge(project.approvalStatus)
                    return (
                      <tr
                        key={project.id}
                        onClick={() => setSelectedProjectId(project.id)}
                        className={`cursor-pointer transition-colors ${
                          selected ? 'bg-[#E0F2F7]/60' : 'hover:bg-[#F7FBFC]'
                        }`}
                      >
                        <td className="px-5 py-3.5 align-middle">
                          <button
                            type="button"
                            onClick={() => setSelectedProjectId(project.id)}
                            className="text-left"
                          >
                            <p className="font-semibold text-[#0B2545]">{project.clientLabel}</p>
                            <p className="font-mono-tb text-[11px] text-[#4B6584]">{project.id}</p>
                          </button>
                        </td>
                        <td className="px-4 py-3.5 align-middle whitespace-nowrap">
                          <span className="font-mono-tb rounded border border-[#DCEBF1] bg-[#F4F9FC] px-2 py-0.5 text-[11px] font-semibold text-[#0B2545]">
                            {project.activeVersion}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 align-middle whitespace-nowrap">
                          <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${badge.className}`}>
                            {badge.label}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 align-middle whitespace-nowrap">
                          <span className="font-mono-tb font-semibold text-[#0B2545]">
                            {formatRupiah(project.activeValueIdr)}
                          </span>
                          <span className="block text-[11px] text-[#4B6584]">
                            {project.escrowStatus}: {formatRupiah(project.escrowHeldIdr)}
                          </span>
                        </td>
                        <td className="font-mono-tb px-5 py-3.5 align-middle whitespace-nowrap text-[11px] text-[#006B82]">
                          {project.latestPdfLabel}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <section aria-label="Riwayat versi proyek terpilih" className="tb-admin-card p-5">
            <p className="text-[13px] font-bold text-[#0B2545]">
              Riwayat Versi: {selectedProject.id} ({selectedProject.clientLabel})
            </p>
            <ol className="mt-3 grid gap-3 md:grid-cols-3">
              {selectedProject.timeline.map((event) => (
                <li key={event.version} className="rounded-lg bg-[#F7FBFC] p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-tb text-[13px] font-bold text-[#0B2545]">
                      {event.version}
                    </span>
                    <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${getTimelineStyle(event.status)}`}>
                      {event.status}
                    </span>
                  </div>
                  <p className="font-mono-tb mt-1 text-[12px] font-semibold text-[#134074]">
                    {formatRupiah(event.valueIdr)}
                  </p>
                  <p className="mt-1 text-[12px] text-[#0B2545]">{event.summary}</p>
                  <p className="font-mono-tb mt-2 text-[10px] text-[#4B6584]">
                    {event.timestamp} • {event.approvedBy}
                  </p>
                </li>
              ))}
            </ol>
          </section>
        </div>
      ) : (
        <section
          id="panel-audit-security"
          role="tabpanel"
          aria-labelledby="tab-audit-security"
          className="tb-admin-card overflow-hidden"
        >
          <div className="flex items-center justify-between gap-2 border-b border-[#E6F0F4] bg-[#F7FBFC] px-5 py-3">
            <div className="flex items-center gap-2 text-[12px] font-semibold text-[#0B2545]">
              <Lock className="size-3.5 text-[#134074]" aria-hidden="true" />
              <span>Log Permanen (Read-Only)</span>
            </div>
            <span className="font-mono-tb text-[11px] text-[#4B6584]">
              {SECURITY_AUDIT_LOGS.length} entri
            </span>
          </div>

          <div className="tb-admin-table-scroll">
            <table className="w-full min-w-[680px] border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-[#E6F0F4] bg-[#F7FBFC] text-[11px] font-semibold text-[#4B6584]">
                  <th scope="col" className="px-5 py-3">ID</th>
                  <th scope="col" className="px-4 py-3">Endpoint</th>
                  <th scope="col" className="px-4 py-3">Aktor &amp; Konteks</th>
                  <th scope="col" className="px-4 py-3">Keputusan</th>
                  <th scope="col" className="px-5 py-3">Alasan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF4F7]">
                {SECURITY_AUDIT_LOGS.map((log) => {
                  const denied = log.decision === 'DITOLAK'
                  return (
                    <tr key={log.id}>
                      <td className="font-mono-tb px-5 py-3.5 align-middle whitespace-nowrap text-[12px] font-semibold text-[#134074]">
                        {log.id}
                      </td>
                      <td className="font-mono-tb px-4 py-3.5 align-middle whitespace-nowrap text-[12px] text-[#0B2545]">
                        {log.endpoint}
                      </td>
                      <td className="px-4 py-3.5 align-middle text-[12px]">
                        <span className="font-mono-tb font-semibold text-[#0B2545]">
                          {log.actorInternalId}
                        </span>
                        <span className="font-mono-tb block text-[11px] text-[#4B6584]">
                          {log.resourceContext}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 align-middle whitespace-nowrap">
                        <span
                          className={`font-mono-tb inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                            denied
                              ? 'border-[#F5B8A8] bg-[#FFF1ED] text-[#A33D26]'
                              : 'border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]'
                          }`}
                        >
                          {log.decision} ({log.httpStatus})
                        </span>
                      </td>
                      <td className="px-5 py-3.5 align-middle text-[12px] text-[#4B6584]">
                        {log.reason}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  )
}
