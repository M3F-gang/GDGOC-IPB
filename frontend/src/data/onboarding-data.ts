import type { ConsentKey, DemoGoal, DemoRole } from '@/lib/demo-preferences'

export interface RoleOption {
  id: DemoRole
  title: string
  subtitle: string
  benefit: string
  workspaceRoute: string
}

export interface GoalOption {
  id: DemoGoal
  title: string
  description: string
  recommended?: boolean
}

export interface ConsentItem {
  id: ConsentKey
  text: string
  required: boolean
}

export const ROLE_OPTIONS: RoleOption[] = [
  {
    id: 'freelancer',
    title: 'Freelancer (Pembuat Website)',
    subtitle: 'Saya yang mengerjakan proyek website.',
    benefit: 'Pisahkan revisi gratis dan fitur tambahan, lalu hitung biayanya secara otomatis.',
    workspaceRoute: '/freelancer',
  },
  {
    id: 'klien',
    title: 'Klien (Pemilik Proyek)',
    subtitle: 'Saya yang memesan pembuatan website.',
    benefit: 'Pantau kemajuan proyek dengan jelas dan setujui setiap perubahan sebelum dikerjakan.',
    workspaceRoute: '/pelanggan',
  },
]

export const GOAL_OPTIONS: Record<DemoRole, GoalOption[]> = {
  freelancer: [
    {
      id: 'samudra',
      title: 'Lihat Contoh Proyek Lengkap',
      description: 'Coba langsung alur pemilahan revisi dan fitur tambahan dari awal sampai akhir.',
      recommended: true,
    },
    {
      id: 'brief',
      title: 'Rapikan Permintaan Klien',
      description: 'Ubah permintaan singkat yang masih kabur menjadi tahapan kerja yang jelas.',
    },
    {
      id: 'tarif',
      title: 'Atur Daftar Harga Tambahan',
      description: 'Tentukan harga jasamu sendiri untuk fitur di luar kesepakatan awal.',
    },
  ],
  klien: [
    {
      id: 'samudra',
      title: 'Lihat Contoh Proyek Lengkap',
      description: 'Lihat cara TrustBridge memisahkan revisi gratis dari biaya fitur tambahan.',
      recommended: true,
    },
    {
      id: 'pengamat',
      title: 'Pantau Kemajuan Proyek',
      description: 'Tanya progres pengerjaan dan dapatkan jawaban sesuai catatan kerja terbaru.',
    },
    {
      id: 'kandidat',
      title: 'Cari Freelancer yang Cocok',
      description: 'Bandingkan kandidat pembuat website lengkap dengan alasan kecocokannya.',
    },
  ],
}

export const CONSENT_ITEMS: ConsentItem[] = [
  {
    id: 'pantau',
    text: 'Saya setuju AI membantu membaca chat proyek untuk membedakan revisi gratis dan fitur tambahan.',
    required: true,
  },
  {
    id: 'samar',
    text: 'Saya tahu nama dan kontak pribadi saya disembunyikan otomatis sebelum diproses AI.',
    required: false,
  },
  {
    id: 'simulasi',
    text: 'Saya paham ini mode simulasi (tanpa uang asli) dan AI tidak bisa melepas dana tanpa persetujuan manusia.',
    required: false,
  },
]

export const STEP_META = [
  { code: '01', label: 'Pilih Peran' },
  { code: '02', label: 'Pilih Tujuan' },
  { code: '03', label: 'Aturan Aman' },
]

export function resolveWorkspaceRoute(role: DemoRole | null): string {
  return ROLE_OPTIONS.find((item) => item.id === role)?.workspaceRoute ?? '/pelanggan'
}
