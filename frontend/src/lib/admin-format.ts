import type {
  AiAnalysisStatus,
  DisputeStatus,
  ProjectAuditRecord,
  ToolAccessLevel,
} from '@/types/admin'

const idrFormatter = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
})

const numberFormatter = new Intl.NumberFormat('id-ID')

export function formatRupiah(amount: number): string {
  return idrFormatter.format(amount).replace(/\u00a0/g, '')
}

export function formatLatency(seconds: number): string {
  return `${seconds.toFixed(1)} dtk`
}

export function formatTokens(tokens: number): string {
  return `${numberFormatter.format(tokens)} tok`
}

export interface BadgeVisual {
  label: string
  className: string
}

export function getAiStatusBadge(status: AiAnalysisStatus): BadgeVisual {
  switch (status) {
    case 'menunggu_tinjauan':
      return {
        label: 'Menunggu Tinjauan',
        className: 'bg-[#FFFBEB] text-[#9A470A] border-[#FCD34D]',
      }
    case 'tinjauan_manual':
      return {
        label: 'Tinjauan Manual',
        className: 'bg-[#FFF1ED] text-[#A33D26] border-[#F5B8A8]',
      }
    case 'indikasi_prompt_injection':
      return {
        label: 'Prompt Injection',
        className: 'bg-[#FFF1ED] text-[#A33D26] border-[#E07A5F]',
      }
    case 'selesai_grounded':
      return {
        label: 'Selesai',
        className: 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]',
      }
    case 'sudah_ditinjau':
      return {
        label: 'Ditinjau',
        className: 'bg-[#E0F2F7] text-[#006B82] border-[#9AD2E3]',
      }
    case 'dieskalasi_mediasi':
      return {
        label: 'Dibahas Bersama',
        className: 'bg-[#FFFBEB] text-[#9A470A] border-[#F59E0B]',
      }
    default:
      return {
        label: String(status),
        className: 'bg-[#F4F9FC] text-[#4B6584] border-[#D2E6EE]',
      }
  }
}

export function isAiFlagActive(status: AiAnalysisStatus): boolean {
  return status === 'tinjauan_manual' || status === 'indikasi_prompt_injection'
}

export function getToolAccessBadge(access: ToolAccessLevel): BadgeVisual {
  switch (access) {
    case 'READ':
      return {
        label: 'READ',
        className: 'bg-[#E8F4FA] text-[#006B82] border-[#BCE0EC]',
      }
    case 'KALKULATOR':
      return {
        label: 'HITUNG',
        className: 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]',
      }
    case 'WRITE_TERBATAS':
      return {
        label: 'WRITE TERBATAS',
        className: 'bg-[#FFFBEB] text-[#9A470A] border-[#FCD34D]',
      }
    default:
      return {
        label: String(access) === 'KALKULATOR_DETERMINISTIK' ? 'HITUNG' : String(access),
        className: 'bg-[#F4F9FC] text-[#4B6584] border-[#D2E6EE]',
      }
  }
}

export function getDisputeStatusBadge(status: DisputeStatus): BadgeVisual {
  switch (status) {
    case 'menunggu_tinjauan':
      return {
        label: 'Perlu Ditinjau',
        className: 'bg-[#FFF1ED] text-[#A33D26] border-[#F5B8A8]',
      }
    case 'sedang_ditinjau':
      return {
        label: 'Sedang Ditinjau',
        className: 'bg-[#E0F2F7] text-[#006B82] border-[#9AD2E3]',
      }
    case 'menunggu_bukti':
      return {
        label: 'Menunggu Bukti',
        className: 'bg-[#FFFBEB] text-[#9A470A] border-[#FCD34D]',
      }
    case 'terjadwal_diskusi':
      return {
        label: 'Terjadwal Diskusi',
        className: 'bg-[#E0F2F7] text-[#0B2545] border-[#7FBCD2]',
      }
    case 'selesai_disepakati':
      return {
        label: 'Disepakati Bersama',
        className: 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]',
      }
    default:
      return {
        label: String(status),
        className: 'bg-[#F4F9FC] text-[#4B6584] border-[#D2E6EE]',
      }
  }
}

export function isDisputeOpen(status: DisputeStatus): boolean {
  return status !== 'selesai_disepakati'
}

export function getProjectApprovalBadge(
  status: ProjectAuditRecord['approvalStatus'],
): BadgeVisual {
  switch (status) {
    case 'Disetujui':
      return {
        label: 'Disetujui',
        className: 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]',
      }
    case 'Menunggu Revisi':
      return {
        label: 'Menunggu Revisi',
        className: 'bg-[#FFFBEB] text-[#9A470A] border-[#FCD34D]',
      }
    case 'Beda Pendapat':
      return {
        label: 'Beda Pendapat',
        className: 'bg-[#FFF1ED] text-[#A33D26] border-[#F5B8A8]',
      }
    case 'Draf Aktif':
      return {
        label: 'Draf Aktif',
        className: 'bg-[#E0F2F7] text-[#006B82] border-[#9AD2E3]',
      }
    default:
      return {
        label: String(status),
        className: 'bg-[#F4F9FC] text-[#4B6584] border-[#D2E6EE]',
      }
  }
}

export const DISPUTE_STATUS_OPTIONS: Array<{ value: DisputeStatus; label: string }> = [
  { value: 'sedang_ditinjau', label: 'Sedang Ditinjau' },
  { value: 'menunggu_bukti', label: 'Menunggu Bukti' },
  { value: 'terjadwal_diskusi', label: 'Terjadwal Diskusi' },
  { value: 'selesai_disepakati', label: 'Disepakati Bersama' },
]
