import { useState } from 'react'
import { ExternalLink, Scale } from 'lucide-react'
import {
  DISPUTE_STATUS_OPTIONS,
  formatRupiah,
  getDisputeStatusBadge,
} from '@/lib/admin-format'
import type { DisputeStatus, DisputeTicket } from '@/types/admin'

interface DisputeCenterTabProps {
  tickets: DisputeTicket[]
  activeTicketId: string
  onSelectTicket: (ticketId: string) => void
  onUpdateTicket: (ticketId: string, status: DisputeStatus, mediatorNote: string) => void
  onNotify: (message: string, tone?: 'info' | 'success' | 'warning') => void
}

function TicketUpdateForm({
  ticket,
  onUpdateTicket,
}: {
  ticket: DisputeTicket
  onUpdateTicket: (ticketId: string, status: DisputeStatus, mediatorNote: string) => void
}) {
  const initialStatus: DisputeStatus =
    ticket.status === 'menunggu_tinjauan' ? 'sedang_ditinjau' : ticket.status
  const [selectedStatus, setSelectedStatus] = useState<DisputeStatus>(initialStatus)
  const [noteDraft, setNoteDraft] = useState(ticket.mediatorNote)

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        onUpdateTicket(ticket.id, selectedStatus, noteDraft)
      }}
      className="space-y-3 border-t border-[#E6F0F4] pt-4"
    >
      <div>
        <label
          htmlFor={`note-${ticket.id}`}
          className="block text-[12px] font-semibold text-[#0B2545]"
        >
          Catatan Peninjau
        </label>
        <textarea
          id={`note-${ticket.id}`}
          rows={2}
          value={noteDraft}
          onChange={(event) => setNoteDraft(event.target.value)}
          placeholder="Tulis ringkasan diskusi atau bukti tambahan yang diminta..."
          className="mt-1.5 w-full rounded-lg border border-[#D2E6EE] bg-[#F9FCFD] p-2.5 text-[12px] text-[#0B2545] placeholder:text-[#627D98] focus:border-[#0096B4] focus:bg-white"
        />
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
        <div className="flex-1">
          <label
            htmlFor={`status-${ticket.id}`}
            className="block text-[12px] font-semibold text-[#0B2545]"
          >
            Status Tiket
          </label>
          <select
            id={`status-${ticket.id}`}
            value={selectedStatus}
            onChange={(event) => setSelectedStatus(event.target.value as DisputeStatus)}
            className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#D2E6EE] bg-white px-3 py-1.5 text-[12px] font-medium text-[#0B2545] focus:border-[#0096B4] sm:min-h-[38px]"
          >
            {DISPUTE_STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <button
          type="submit"
          className="min-h-[44px] rounded-lg bg-[#134074] px-4 py-2 text-[12px] font-semibold text-white hover:bg-[#1D4E89] sm:min-h-[38px]"
        >
          Simpan
        </button>
      </div>
    </form>
  )
}

export function DisputeCenterTab({
  tickets,
  activeTicketId,
  onSelectTicket,
  onUpdateTicket,
  onNotify,
}: DisputeCenterTabProps) {
  const activeTicket = tickets.find((item) => item.id === activeTicketId) ?? tickets[0]

  if (!activeTicket) {
    return (
      <div className="tb-admin-card p-8 text-center text-[13px] text-[#4B6584]">
        Belum ada kasus beda pendapat.
      </div>
    )
  }

  const badge = getDisputeStatusBadge(activeTicket.status)

  return (
    <div className="tb-fade-in space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-bold tracking-tight text-[#0B2545]">
            Beda Pendapat
          </h1>
          <p className="mt-1 text-[13px] text-[#4B6584]">
            Tinjau kesepakatan terkunci dan keterangan dua pihak secara netral.
          </p>
        </div>

        {tickets.length > 1 && (
          <div role="tablist" aria-label="Pilih tiket beda pendapat" className="flex flex-wrap gap-1.5">
            {tickets.map((ticket) => (
              <button
                key={ticket.id}
                type="button"
                role="tab"
                aria-selected={ticket.id === activeTicket.id}
                onClick={() => onSelectTicket(ticket.id)}
                className={`font-mono-tb min-h-[44px] rounded-full border px-3 py-1 text-[12px] font-semibold sm:min-h-[34px] ${
                  ticket.id === activeTicket.id
                    ? 'border-[#134074] bg-[#134074] text-white'
                    : 'border-[#D2E6EE] bg-white text-[#4B6584] hover:bg-[#E0F2F7]'
                }`}
              >
                {ticket.id}
              </button>
            ))}
          </div>
        )}
      </div>

      <div
        role="note"
        className="flex items-center gap-2.5 rounded-lg border border-[#BCE0EC] bg-[#E8F5FA] px-4 py-2.5 text-[12px] text-[#0B2545]"
      >
        <Scale className="size-4 shrink-0 text-[#006B82]" aria-hidden="true" />
        <p>
          AI hanya merangkum kronologi dan bukti tanpa menentukan pemenang. Keputusan diselesaikan lewat diskusi bersama manusia.
        </p>
      </div>

      <div className="tb-admin-card flex flex-wrap items-center justify-between gap-3 px-5 py-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono-tb text-[12px] font-bold text-[#134074]">
              {activeTicket.id}
            </span>
            <span className="font-mono-tb text-[12px] text-[#4B6584]">
              {activeTicket.projectId}
            </span>
            <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${badge.className}`}>
              {badge.label}
            </span>
          </div>
          <h2 className="mt-1 text-[15px] font-bold text-[#0B2545]">
            {activeTicket.projectTitle}
          </h2>
        </div>

        <div className="text-left sm:text-right">
          <p className="text-[11px] text-[#4B6584]">Nilai dibahas (simulasi)</p>
          <p className="font-mono-tb text-[16px] font-bold text-[#0B2545]">
            {formatRupiah(activeTicket.disputedValueIdr)}
          </p>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="tb-admin-card space-y-5 p-5">
          <div>
            <h3 className="text-[13px] font-bold text-[#0B2545]">
              Klausul Terkunci (v1.0)
            </h3>
            <div className="mt-2.5 space-y-2">
              {activeTicket.lockedClauses.map((clause) => (
                <div key={clause.id} className="rounded-lg bg-[#F7FBFC] p-3">
                  <p className="font-mono-tb text-[12px] font-semibold text-[#134074]">
                    {clause.id} • {clause.title}
                  </p>
                  <p className="mt-1 text-[12px] text-[#0B2545]">{clause.summary}</p>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h3 className="text-[13px] font-bold text-[#0B2545]">
              Perbedaan {activeTicket.versionDiff.fromVersion} vs {activeTicket.versionDiff.toVersion}
            </h3>
            <div className="tb-admin-table-scroll mt-2">
              <table className="w-full min-w-[320px] border-collapse text-left text-[12px]">
                <thead>
                  <tr className="border-b border-[#E6F0F4] text-[10px] font-semibold text-[#4B6584] uppercase">
                    <th scope="col" className="py-2 pr-2">Bagian</th>
                    <th scope="col" className="px-2 py-2">Lama</th>
                    <th scope="col" className="py-2 pl-2">Usulan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF4F7]">
                  {activeTicket.versionDiff.rows.map((row) => (
                    <tr key={row.field}>
                      <td className="py-2 pr-2 font-medium text-[#0B2545]">{row.field}</td>
                      <td className="px-2 py-2 text-[#4B6584]">{row.previousValue}</td>
                      <td
                        className={`py-2 pl-2 font-medium ${
                          row.status === 'added'
                            ? 'text-[#047857]'
                            : row.status === 'changed'
                              ? 'text-[#9A470A]'
                              : 'text-[#4B6584]'
                        }`}
                      >
                        {row.proposedValue}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div>
            <h3 className="text-[13px] font-bold text-[#0B2545]">Bukti (Fiktif)</h3>
            <ul className="mt-2 divide-y divide-[#EDF4F7]">
              {activeTicket.evidenceLinks.map((evidence) => (
                <li key={evidence.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-[12px] font-medium text-[#0B2545]">
                      {evidence.label}
                    </p>
                    <p className="font-mono-tb text-[10px] text-[#4B6584]">
                      Oleh: {evidence.uploadedBy}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onNotify(`Bukti ${evidence.id} hanya contoh simulasi.`, 'info')
                    }
                    className="inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded border border-[#D2E6EE] px-3 py-1 text-[11px] font-semibold text-[#134074] hover:bg-[#E0F2F7] sm:min-h-[30px] sm:px-2.5"
                  >
                    <span>Lihat</span>
                    <ExternalLink className="size-3" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="tb-admin-card flex flex-col justify-between space-y-5 p-5">
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-lg bg-[#F7FBFC] p-3">
                <p className="text-[11px] font-bold text-[#006B82]">
                  Klien ({activeTicket.clientInternalId})
                </p>
                <p className="mt-1 text-[12px] leading-relaxed text-[#0B2545]">
                  {activeTicket.clientClaim}
                </p>
              </div>
              <div className="rounded-lg bg-[#F7FBFC] p-3">
                <p className="text-[11px] font-bold text-[#134074]">
                  Freelancer ({activeTicket.freelancerInternalId})
                </p>
                <p className="mt-1 text-[12px] leading-relaxed text-[#0B2545]">
                  {activeTicket.freelancerClaim}
                </p>
              </div>
            </div>

            <div>
              <h3 className="text-[13px] font-bold text-[#0B2545]">Kronologi</h3>
              <ol className="mt-2 space-y-2 border-l-2 border-[#DCEBF1] pl-3.5 text-[12px]">
                {activeTicket.chronology.map((entry) => (
                  <li key={entry.id}>
                    <span className="font-mono-tb font-semibold text-[#134074]">
                      {entry.dateLabel}
                    </span>
                    <span className="mx-1.5 text-[#9AB7C9]">•</span>
                    <span className="text-[#0B2545]">{entry.summary}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>

          <TicketUpdateForm
            key={`${activeTicket.id}-${activeTicket.updatedAt}`}
            ticket={activeTicket}
            onUpdateTicket={onUpdateTicket}
          />
        </section>
      </div>
    </div>
  )
}
