import { useEffect, useState } from 'react'
import { formatRupiah } from '../../customer/data'
import type { WorkspaceProject } from '../../lib/workspaceApi'

type Props = {
  project: WorkspaceProject
  onClose: () => void
}

export default function ProjectPdfModal({ project, onClose }: Props) {
  const [viewMode, setViewMode] = useState<'summary' | 'pdf'>('summary')

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  const selectedItems = project.offer_items.filter((item) => item.selected)
  const selectedTotal = selectedItems.reduce((sum, item) => sum + item.price, 0)
  const inlineUrl = `/api/projects/${project.id}/pdf?disposition=inline&v=${project.offer_version}`
  const downloadUrl = `/api/projects/${project.id}/pdf?v=${project.offer_version}`

  const offerBadgeClass =
    project.offer_status === 'Menunggu persetujuan Anda'
      ? 'tbc-status tbc-status-warn'
      : project.offer_status === 'Ditolak'
        ? 'tbc-status tbc-status-danger'
        : project.offer_status === 'Belum ada penawaran'
          ? 'tbc-status tbc-status-muted'
          : 'tbc-status tbc-status-ok'

  return (
    <div
      className="tbc-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="project-pdf-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="tbc-modal">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="project-pdf-title" className="m-0 text-base font-extrabold text-[#0f172a]">
              Pratinjau Dokumen Kesepakatan &amp; Penawaran
            </h2>
            <p className="m-0 mt-1 text-xs text-[#475569]">
              Dokumen dibuat langsung oleh server Go dari data proyek terbaru (simulasi escrow, bukan transaksi riil).
            </p>
          </div>
          <button type="button" className="tbc-btn tbc-btn-secondary" onClick={onClose}>
            Tutup
          </button>
        </div>

        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Mode pratinjau dokumen">
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'summary'}
            className={viewMode === 'summary' ? 'tbc-btn tbc-btn-cobalt' : 'tbc-btn tbc-btn-quiet'}
            onClick={() => setViewMode('summary')}
          >
            Ringkasan Data
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'pdf'}
            className={viewMode === 'pdf' ? 'tbc-btn tbc-btn-cobalt' : 'tbc-btn tbc-btn-quiet'}
            onClick={() => setViewMode('pdf')}
          >
            Pratinjau PDF Server
          </button>
        </div>

        {viewMode === 'summary' ? (
          <div className="grid gap-3 border-y border-[#e2e8f0] py-4 text-[13px]">
            <div className="flex flex-wrap justify-between gap-2">
              <span>
                <strong>Kode proyek:</strong> #{project.id} ({project.agreement_version})
              </span>
              <span className={offerBadgeClass}>{project.offer_status}</span>
            </div>
            <p className="m-0"><strong>Proyek:</strong> {project.name}</p>
            <p className="m-0"><strong>Klien:</strong> {project.client_name} · <strong>Freelancer:</strong> {project.freelancer_label}</p>
            <p className="m-0"><strong>Nilai awal:</strong> {formatRupiah(project.budget)} · <strong>Tambahan disetujui:</strong> {formatRupiah(project.approved_addon_value)}</p>

            <div className="overflow-x-auto">
              <table className="tbc-table mt-1 min-w-[420px]">
                <thead>
                  <tr>
                    <th>Fitur tambahan (v{project.offer_version})</th>
                    <th>Rujukan</th>
                    <th>Status</th>
                    <th>Biaya</th>
                  </tr>
                </thead>
                <tbody>
                  {project.offer_items.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="text-[#475569]">Belum ada fitur tambahan pada proyek ini.</td>
                    </tr>
                  ) : (
                    project.offer_items.map((item) => (
                      <tr key={item.id}>
                        <td>{item.label}</td>
                        <td>{item.clause_ref}</td>
                        <td>{item.selected ? 'Dipilih' : 'Tidak dipilih'}</td>
                        <td>{formatRupiah(item.price)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap justify-between gap-2 pt-2">
              <span className="font-semibold text-[#334155]">
                Tambahan terpilih: {formatRupiah(selectedTotal)}
              </span>
              <strong className="text-base text-[#0f172a]">
                Total proyek (terpilih): {formatRupiah(project.budget + selectedTotal)}
              </strong>
            </div>
          </div>
        ) : (
          <div className="border-y border-[#e2e8f0] py-3">
            <iframe
              title={`Pratinjau PDF proyek ${project.name}`}
              src={inlineUrl}
              className="h-[320px] w-full rounded border border-[#cbd5e1] bg-[#f8fafc] sm:h-[420px]"
            />
          </div>
        )}

        <div className="flex flex-wrap justify-end gap-2">
          <a
            href={inlineUrl}
            target="_blank"
            rel="noreferrer"
            className="tbc-btn tbc-btn-secondary"
          >
            Buka Tab Baru
          </a>
          <a
            href={downloadUrl}
            download={`trustbridge-project-${project.id}.pdf`}
            className="tbc-btn tbc-btn-secondary"
          >
            Unduh PDF
          </a>
          <button type="button" className="tbc-btn tbc-btn-primary" onClick={onClose}>
            Selesai meninjau
          </button>
        </div>
      </div>
    </div>
  )
}
