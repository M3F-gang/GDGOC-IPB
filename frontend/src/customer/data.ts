import type {
  CandidateProfile,
  CustomerProjectState,
  CustomerWorkspaceState,
  ObserverAnswer,
  OfferItem,
  ProgressUpdate,
} from './types'

export const AMBIGUOUS_PATTERNS = [
  'sekalian',
  'yang simpel saja',
  'simpel saja',
  'secukupnya',
  'nanti menyusul',
  'seperti biasa',
  'yang bagus',
  'cepat saja',
  'tidak ribet',
]

export function detectAmbiguousPhrases(text: string): string[] {
  const lower = text.toLowerCase()
  return AMBIGUOUS_PATTERNS.filter((phrase) => lower.includes(phrase))
}

export function formatRupiah(amount: number): string {
  return 'Rp' + Math.round(amount).toLocaleString('id-ID')
}

export function calculateSelectedOfferTotal(items: OfferItem[]): number {
  return items
    .filter((item) => item.selected)
    .reduce((sum, item) => sum + item.price, 0)
}

export function answerFromProgressNotes(
  question: string,
  updates: ProgressUpdate[],
  baseValue: number,
  approvedAddonValue: number,
  remainingRevisions: number,
): Omit<ObserverAnswer, 'id' | 'timestamp'> {
  const lower = question.toLowerCase().trim()

  if (updates.length === 0) {
    return {
      question,
      answer:
        'Belum ada catatan progres yang dipublikasikan freelancer. Agen tidak mengarang jawaban di luar catatan resmi proyek.',
      citations: [],
    }
  }

  if (lower.includes('biaya') || lower.includes('bayar') || lower.includes('total') || lower.includes('harga')) {
    return {
      question,
      answer: `Nilai proyek saat ini tercatat ${formatRupiah(baseValue + approvedAddonValue)} (kesepakatan awal ${formatRupiah(baseValue)} ditambah pekerjaan tambahan yang disetujui ${formatRupiah(approvedAddonValue)}). Semua pembayaran bersifat simulasi.`,
      citations: ['Ringkasan kesepakatan'],
    }
  }

  if (lower.includes('revisi') || lower.includes('jatah')) {
    return {
      question,
      answer: `Sisa jatah revisi tampilan Anda saat ini adalah ${remainingRevisions} putaran sesuai catatan kesepakatan.`,
      citations: ['Klausul 2'],
    }
  }

  if (lower.includes('admin') || lower.includes('pembayaran online') || lower.includes('payment')) {
    return {
      question,
      answer:
        'Belum ada catatan pengerjaan untuk dashboard admin atau pembayaran online pada log progres yang tampil. Fitur tersebut baru masuk pengerjaan setelah Anda menyetujui penawaran tambahan.',
      citations: ['Catatan progres aktif'],
    }
  }

  const latest = updates[0]
  const summaryLines = updates
    .slice(0, 2)
    .map((u) => `${u.milestoneRef}: ${u.title} (${u.plainSummary})`)
    .join(' ')

  return {
    question,
    answer: `Berdasarkan ${updates.length} catatan progres yang dibagikan freelancer, perkembangan terbaru ada di ${latest.milestoneRef}. ${summaryLines}`,
    citations: updates.slice(0, 2).map((u) => `${u.milestoneRef} · ${u.createdAt}`),
  }
}

export function matchCandidates(
  candidates: CandidateProfile[],
  needText: string,
  budgetMax: number,
) {
  const tokens = needText
    .toLowerCase()
    .split(/[^a-z0-9+]+/)
    .filter((t) => t.length >= 2)

  return candidates
    .map((candidate) => {
      const matchedSkills = candidate.skills.filter((skill) =>
        tokens.some((token) => skill.toLowerCase().includes(token) || token.includes(skill.toLowerCase())),
      )
      const budgetFits =
        budgetMax <= 0 ||
        (candidate.budgetMin <= budgetMax && candidate.budgetMax >= budgetMax * 0.5)

      const reasons: string[] = []
      if (matchedSkills.length > 0) {
        reasons.push(`Cocok pada keahlian: ${matchedSkills.join(', ')}.`)
      } else if (needText.toLowerCase().includes('profil') || needText.toLowerCase().includes('website')) {
        reasons.push(`Berpengalaman pada proyek ${candidate.roleTitle.toLowerCase()}.`)
      }
      if (budgetFits && budgetMax > 0) {
        reasons.push(
          `Kisaran tarif (${formatRupiah(candidate.budgetMin)} - ${formatRupiah(candidate.budgetMax)}) sesuai anggaran Anda.`,
        )
      }
      if (candidate.availability === 'Tersedia') {
        reasons.push('Status ketersediaan saat ini: Tersedia.')
      } else {
        reasons.push('Status ketersediaan: Terbatas (konfirmasi jadwal terlebih dahulu).')
      }

      const rank =
        matchedSkills.length * 3 +
        (budgetFits ? 2 : 0) +
        (candidate.availability === 'Tersedia' ? 1 : 0)

      return { candidate, matchedSkills, budgetFits, reasons, rank }
    })
    .sort((a, b) => b.rank - a.rank)
}

export const INITIAL_CUSTOMER_STATE: CustomerProjectState = {
  id: 'TB-DEMO-001',
  title: 'Website Profil Perusahaan 5 Halaman',
  freelancerLabel: 'Freelancer Demo (Fiktif)',
  agreementVersion: 'v1.0',
  baseValue: 2_000_000,
  approvedAddonValue: 0,
  revisionQuota: 2,
  revisionsUsed: 1,
  deadline: '12 Januari 2027',
  agentConsentAccepted: true,
  clauses: [
    {
      id: 'k1',
      code: 'Klausul 1',
      title: 'Ruang lingkup utama',
      detail:
        'Website statis 5 halaman: Beranda, Tentang, Layanan, Portofolio, dan Kontak. Tidak mencakup dashboard admin maupun integrasi pembayaran online.',
    },
    {
      id: 'k2',
      code: 'Klausul 2',
      title: 'Jatah revisi tampilan',
      detail:
        'Termasuk 2 putaran revisi minor pada tampilan (warna, huruf, tata letak ringan). Permintaan fitur baru di luar Klausul 1 masuk penawaran tambahan.',
    },
    {
      id: 'k3',
      code: 'Klausul 3',
      title: 'Skema escrow simulasi',
      detail:
        'Nilai proyek Rp2.000.000 dibagi menjadi 2 milestone. Dana hanya berupa simulasi pencatatan; tidak ada uang nyata yang ditampung.',
    },
    {
      id: 'k4',
      code: 'Klausul 4',
      title: 'Kendali persetujuan pelanggan',
      detail:
        'Agen AI tidak dapat menyetujui hasil, mengubah nilai proyek, atau melepas dana. Semua keputusan berada di tangan Anda dan freelancer.',
    },
  ],
  milestones: [
    {
      id: 'm1',
      title: 'Milestone 1: Desain & halaman utama',
      deliverable: 'Halaman Beranda, Tentang, dan sistem warna responsif',
      criteria: 'Tata letak selaras identitas merek, responsif di ponsel dan desktop',
      amount: 1_000_000,
      dueDate: '5 Januari 2027',
      status: 'Disetujui',
      evidenceUrl: 'https://contoh-simulasi.trustbridge.local/pratinjau-m1',
      evidenceNote: 'Pratinjau 2 halaman utama telah diperiksa dan disetujui.',
      clientFeedback: '',
    },
    {
      id: 'm2',
      title: 'Milestone 2: Sisa 3 halaman & formulir kontak',
      deliverable: 'Halaman Layanan, Portofolio, dan Kontak lengkap dengan validasi',
      criteria: 'Semua tautan berfungsi, formulir menampilkan pesan konfirmasi, dan revisi putaran ke-2 tuntas',
      amount: 1_000_000,
      dueDate: '12 Januari 2027',
      status: 'Menunggu tinjauan',
      evidenceUrl: 'https://contoh-simulasi.trustbridge.local/pratinjau-m2',
      evidenceNote: 'Seluruh 3 halaman sisa dan formulir kontak telah selesai diunggah untuk ditinjau.',
      clientFeedback: '',
    },
  ],
  approvals: [
    {
      id: 'a1',
      version: 'v1.0',
      actor: 'Klien',
      action: 'Menyetujui kesepakatan awal Rp2.000.000 dan mendanai (simulasi) Milestone 1.',
      timestamp: '26 Des 2026, 09:15',
    },
    {
      id: 'a2',
      version: 'v1.0',
      actor: 'Freelancer',
      action: 'Menyetujui ruang lingkup 5 halaman statis dengan 2 putaran revisi tampilan.',
      timestamp: '26 Des 2026, 09:20',
    },
    {
      id: 'a3',
      version: 'v1.0',
      actor: 'Klien',
      action: 'Menyetujui hasil Milestone 1 (pelepasan simulasi Rp1.000.000).',
      timestamp: '26 Des 2026, 13:40',
    },
  ],
  messages: [
    {
      id: 'msg1',
      sender: 'Klien',
      text: 'Kak, ganti warna tombol dan hurufnya ya. Sekalian tambah dashboard admin sama pembayaran online.',
      timestamp: '14:15',
      ambiguousPhrases: ['sekalian'],
    },
    {
      id: 'msg2',
      sender: 'Freelancer',
      text: 'Terima kasih atas masukannya. Perubahan warna tombol dan huruf masuk sisa 1 putaran revisi. Untuk dashboard admin dan pembayaran online, saya kirimkan draf penawaran tambahan sesuai tarif agar Anda bisa memilih fitur mana yang disetujui.',
      timestamp: '14:22',
      ambiguousPhrases: [],
    },
  ],
  offerVersion: 1,
  offerStatus: 'Menunggu persetujuan Anda',
  offerItems: [
    {
      id: 'of1',
      label: 'Dashboard admin',
      clauseRef: 'Klausul 1',
      reason: 'Fitur pengelolaan konten baru di luar kesepakatan website statis 5 halaman.',
      price: 500_000,
      selected: true,
    },
    {
      id: 'of2',
      label: 'Pembayaran online',
      clauseRef: 'Klausul 1',
      reason: 'Integrasi pembayaran daring berada di luar ruang lingkup awal.',
      price: 750_000,
      selected: false,
    },
  ],
  progressUpdates: [
    {
      id: 'p1',
      title: 'Sisa 3 halaman selesai dirapikan',
      plainSummary:
        'Halaman Layanan, Portofolio, dan Kontak sudah bisa dibuka di ponsel maupun laptop dan siap Anda tinjau.',
      milestoneRef: 'Milestone 2',
      createdAt: '26 Des 2026, 13:55',
    },
    {
      id: 'p2',
      title: 'Halaman utama selesai ditata',
      plainSummary:
        'Tampilan Beranda dan Tentang sudah disetujui pada Milestone 1.',
      milestoneRef: 'Milestone 1',
      createdAt: '26 Des 2026, 11:30',
    },
  ],
  observerHistory: [],
  candidates: [
    {
      id: 'cand1',
      displayName: 'Kandidat Fiktif A',
      roleTitle: 'Frontend Website Profil & Katalog',
      experience: '2 tahun mengerjakan website profil usaha dan katalog produk',
      skills: ['React', 'TypeScript', 'Tailwind CSS', 'Landing Page'],
      budgetMin: 1_500_000,
      budgetMax: 3_500_000,
      availability: 'Tersedia',
      portfolioNote: 'Data fiktif: portofolio website profil 5 halaman dan formulir kontak.',
      invited: false,
    },
    {
      id: 'cand2',
      displayName: 'Kandidat Fiktif B',
      roleTitle: 'Fullstack Web & Pembayaran Online',
      experience: '3 tahun membangun dashboard admin dan integrasi pembayaran',
      skills: ['React', 'Node.js', 'MySQL', 'Dashboard Admin', 'Pembayaran'],
      budgetMin: 2_500_000,
      budgetMax: 6_000_000,
      availability: 'Tersedia',
      portfolioNote: 'Data fiktif: pengalaman toko katalog dengan panel admin sederhana.',
      invited: false,
    },
    {
      id: 'cand3',
      displayName: 'Kandidat Fiktif C',
      roleTitle: 'Desainer UI & Website Statis',
      experience: '1,5 tahun fokus pada tampilan responsif dan keterbacaan',
      skills: ['HTML', 'CSS', 'Figma', 'Tailwind CSS', 'Website Statis'],
      budgetMin: 1_000_000,
      budgetMax: 2_500_000,
      availability: 'Terbatas',
      portfolioNote: 'Data fiktif: cocok untuk website statis ringan dengan tenggat fleksibel.',
      invited: false,
    },
  ],
  profile: {
    displayName: 'Pelanggan Demo',
    companyName: '',
    email: 'pelanggan@contoh-simulasi.local',
    phone: '',
    city: 'Malang',
    preferredBudget: 'Rp1.500.000 - Rp3.000.000',
    notes: 'Mencari pengembangan website profil yang jelas sejak kesepakatan awal.',
    avatarUrl: '',
  },
}

const SECOND_PROJECT_STATE: CustomerProjectState = {
  id: 'TB-DEMO-002',
  title: 'Landing Page Katalog Toko Roti',
  freelancerLabel: 'Kandidat Fiktif C',
  agreementVersion: 'v1.0',
  baseValue: 1_500_000,
  approvedAddonValue: 0,
  revisionQuota: 2,
  revisionsUsed: 0,
  deadline: '22 Januari 2027',
  agentConsentAccepted: true,
  clauses: [
    {
      id: 'k2-1',
      code: 'Klausul 1',
      title: 'Ruang lingkup utama',
      detail:
        'Landing page 1 halaman panjang berisi profil toko, katalog 12 produk roti, jam buka, dan tombol pesan WhatsApp.',
    },
    {
      id: 'k2-2',
      code: 'Klausul 2',
      title: 'Jatah revisi tampilan',
      detail:
        'Termasuk 2 putaran revisi minor untuk warna, foto katalog, dan urutan bagian halaman.',
    },
    {
      id: 'k2-3',
      code: 'Klausul 3',
      title: 'Escrow simulasi',
      detail:
        'Nilai proyek Rp1.500.000 dibagi menjadi 2 milestone pencatatan simulasi.',
    },
  ],
  milestones: [
    {
      id: 'm2-1',
      title: 'Milestone 1: Tata letak & katalog produk',
      deliverable: 'Struktur halaman utama dan grid 12 kartu produk responsif',
      criteria: 'Foto produk proporsional dan nyaman dibuka pada layar ponsel',
      amount: 750_000,
      dueDate: '14 Januari 2027',
      status: 'Didanai (simulasi)',
      evidenceUrl: '',
      evidenceNote: '',
      clientFeedback: '',
    },
    {
      id: 'm2-2',
      title: 'Milestone 2: Tombol pesan & rilis akhir',
      deliverable: 'Tautan pesan WhatsApp per produk dan informasi lokasi toko',
      criteria: 'Semua tombol mengarah ke format pesan yang benar dan bebas tautan rusak',
      amount: 750_000,
      dueDate: '22 Januari 2027',
      status: 'Menunggu pendanaan',
      evidenceUrl: '',
      evidenceNote: '',
      clientFeedback: '',
    },
  ],
  approvals: [
    {
      id: 'a2-1',
      version: 'v1.0',
      actor: 'Klien',
      action: 'Menyetujui kesepakatan awal Rp1.500.000 dan mendanai (simulasi) Milestone 1.',
      timestamp: '27 Des 2026, 09:05',
    },
    {
      id: 'a2-2',
      version: 'v1.0',
      actor: 'Freelancer',
      action: 'Menyetujui ruang lingkup landing page katalog 12 produk.',
      timestamp: '27 Des 2026, 09:12',
    },
  ],
  messages: [
    {
      id: 'msg2-1',
      sender: 'Freelancer',
      text: 'Halo! Foto 12 produk roti sudah saya terima. Saya mulai susun tampilan mobile dan katalog utamanya hari ini ya.',
      timestamp: '10:05',
      ambiguousPhrases: [],
    },
  ],
  offerVersion: 1,
  offerStatus: 'Disetujui semua',
  offerItems: [],
  progressUpdates: [
    {
      id: 'p2-1',
      title: 'Pengumpulan aset foto produk selesai',
      plainSummary: 'Semua 12 foto roti sudah dirapikan ukurannya dan siap masuk ke desain halaman katalog.',
      milestoneRef: 'Milestone 1',
      createdAt: '27 Des 2026, 10:15',
    },
  ],
  observerHistory: [],
  candidates: INITIAL_CUSTOMER_STATE.candidates,
  profile: INITIAL_CUSTOMER_STATE.profile,
}

export const INITIAL_WORKSPACE_STATE: CustomerWorkspaceState = {
  activeProjectId: INITIAL_CUSTOMER_STATE.id,
  projects: [INITIAL_CUSTOMER_STATE, SECOND_PROJECT_STATE],
  candidates: INITIAL_CUSTOMER_STATE.candidates,
  profile: INITIAL_CUSTOMER_STATE.profile,
}

export function createProjectFromDraft(
  existingCount: number,
  payload: { title: string; budget: number; deadline: string; revisionQuota: number },
  candidates: CandidateProfile[],
  profile: CustomerWorkspaceState['profile'],
): CustomerProjectState {
  const num = String(existingCount + 1).padStart(3, '0')
  const half = Math.round(payload.budget / 2)
  const remainder = payload.budget - half
  return {
    id: `TB-DEMO-${num}`,
    title: payload.title,
    freelancerLabel: 'Belum dipilih',
    agreementVersion: 'v1.0',
    baseValue: payload.budget,
    approvedAddonValue: 0,
    revisionQuota: payload.revisionQuota,
    revisionsUsed: 0,
    deadline: payload.deadline,
    agentConsentAccepted: true,
    clauses: [
      {
        id: `k-${Date.now()}-1`,
        code: 'Klausul 1',
        title: 'Ruang lingkup awal',
        detail: `Draf awal untuk "${payload.title}". Rincian akhir dilengkapi bersama freelancer sebelum dimulai.`,
      },
      {
        id: `k-${Date.now()}-2`,
        code: 'Klausul 2',
        title: 'Jatah revisi tampilan',
        detail: `Termasuk ${payload.revisionQuota} putaran revisi minor sesuai kesepakatan awal.`,
      },
    ],
    milestones: [
      {
        id: `m-${Date.now()}-1`,
        title: 'Milestone 1: Perancangan & pengerjaan awal',
        deliverable: 'Tahap pertama sesuai ruang lingkup yang disepakati',
        criteria: 'Draf awal dapat ditinjau oleh pelanggan',
        amount: half,
        dueDate: payload.deadline,
        status: 'Menunggu pendanaan',
        evidenceUrl: '',
        evidenceNote: '',
        clientFeedback: '',
      },
      {
        id: `m-${Date.now()}-2`,
        title: 'Milestone 2: Penyelesaian & serah terima',
        deliverable: 'Hasil akhir lengkap sesuai kriteria penerimaan',
        criteria: 'Seluruh revisi yang disepakati tuntas',
        amount: remainder,
        dueDate: payload.deadline,
        status: 'Menunggu pendanaan',
        evidenceUrl: '',
        evidenceNote: '',
        clientFeedback: '',
      },
    ],
    approvals: [
      {
        id: `a-${Date.now()}`,
        version: 'draf',
        actor: 'Klien',
        action: `Membuat draf proyek baru "${payload.title}" (${formatRupiah(payload.budget)}, ${payload.revisionQuota} putaran revisi).`,
        timestamp: 'Hari ini',
      },
    ],
    messages: [],
    offerVersion: 1,
    offerStatus: 'Disetujui semua',
    offerItems: [],
    progressUpdates: [],
    observerHistory: [],
    candidates,
    profile,
  }
}
