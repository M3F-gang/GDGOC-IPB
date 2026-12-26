import { useEffect, useState } from 'react'
import { FileCheck2, RotateCcw } from 'lucide-react'
import { Link } from 'react-router-dom'
import {
  answerFromProgressNotes,
  calculateSelectedOfferTotal,
  detectAmbiguousPhrases,
  formatRupiah,
  INITIAL_CUSTOMER_STATE,
} from './data'
import CandidateFinderTab from './components/CandidateFinderTab'
import ChatOfferTab from './components/ChatOfferTab'
import CustomerProfileTab from './components/CustomerProfileTab'
import NewProjectTab from './components/NewProjectTab'
import ObserverPageTab from './components/ObserverPageTab'
import ProjectApprovalTab from './components/ProjectApprovalTab'
import type { CustomerProfile, CustomerProjectState, CustomerTab } from './types'
import './customer.css'

const STORAGE_KEY = 'trustbridge-customer-demo-v1'

const NAV_ITEMS: { id: CustomerTab; label: string; subtitle: string }[] = [
  {
    id: 'chat',
    label: 'Chat & Penawaran',
    subtitle: 'Diskusikan permintaan dan pilih fitur tambahan sebelum biaya berubah.',
  },
  {
    id: 'proyek',
    label: 'Milestone & Persetujuan',
    subtitle: 'Periksa bukti hasil kerja, setujui milestone, atau catat revisi.',
  },
  {
    id: 'pengamat',
    label: 'Pengamat Klien',
    subtitle: 'Ringkasan progres dalam bahasa awam berdasarkan catatan resmi.',
  },
  {
    id: 'kandidat',
    label: 'Cari Kandidat',
    subtitle: 'Cocokkan kebutuhan website dengan profil fiktif beserta alasannya.',
  },
  {
    id: 'buat',
    label: 'Buat Proyek',
    subtitle: 'Susun ruang lingkup awal, anggaran, dan batas revisi sebelum deal.',
  },
  {
    id: 'profil',
    label: 'Profil Saya',
    subtitle: 'Kelola informasi kontak dan preferensi proyek Anda.',
  },
]

function loadInitialState(): CustomerProjectState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return INITIAL_CUSTOMER_STATE
    const parsed = JSON.parse(raw) as Partial<CustomerProjectState>
    return {
      ...INITIAL_CUSTOMER_STATE,
      ...parsed,
      profile: {
        ...INITIAL_CUSTOMER_STATE.profile,
        ...(parsed.profile ?? {}),
      },
    }
  } catch {
    return INITIAL_CUSTOMER_STATE
  }
}

function formatNowShort(): string {
  const now = new Date()
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
}

export default function CustomerPage() {
  const [activeTab, setActiveTab] = useState<CustomerTab>('chat')
  const [project, setProject] = useState<CustomerProjectState>(loadInitialState)
  const [pdfOpen, setPdfOpen] = useState(false)

  useEffect(() => {
    document.title = 'Workspace Pelanggan | TrustBridge'
  }, [])

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(project))
    } catch {
      // Abaikan jika localStorage diblokir browser.
    }
  }, [project])

  useEffect(() => {
    if (!pdfOpen) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setPdfOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [pdfOpen])

  const totalApprovedValue = project.baseValue + project.approvedAddonValue
  const remainingRevisions = Math.max(0, project.revisionQuota - project.revisionsUsed)
  const selectedOfferTotal = calculateSelectedOfferTotal(project.offerItems)
  const pendingReviewCount = project.milestones.filter((m) => m.status === 'Menunggu tinjauan').length
  const pendingOfferCount = project.offerStatus === 'Menunggu persetujuan Anda' ? project.offerItems.length : 0
  const currentNav = NAV_ITEMS.find((n) => n.id === activeTab) ?? NAV_ITEMS[0]

  function handleFundMilestone(milestoneId: string) {
    setProject((prev) => {
      const target = prev.milestones.find((m) => m.id === milestoneId)
      return {
        ...prev,
        milestones: prev.milestones.map((m) =>
          m.id === milestoneId ? { ...m, status: 'Didanai (simulasi)' } : m,
        ),
        approvals: [
          ...prev.approvals,
          {
            id: 'a-' + Date.now(),
            version: prev.agreementVersion,
            actor: 'Klien',
            action: `Pendanaan simulasi ${target ? formatRupiah(target.amount) : ''} dicatat untuk ${target?.title ?? 'milestone'}.`,
            timestamp: `Hari ini, ${formatNowShort()}`,
          },
        ],
      }
    })
  }

  function handleApproveMilestone(milestoneId: string) {
    setProject((prev) => {
      const target = prev.milestones.find((m) => m.id === milestoneId)
      return {
        ...prev,
        milestones: prev.milestones.map((m) =>
          m.id === milestoneId ? { ...m, status: 'Disetujui' } : m,
        ),
        approvals: [
          ...prev.approvals,
          {
            id: 'a-' + Date.now(),
            version: prev.agreementVersion,
            actor: 'Klien',
            action: `Menyetujui bukti hasil dan melepas dana simulasi ${target ? formatRupiah(target.amount) : ''} untuk ${target?.title ?? 'milestone'}.`,
            timestamp: `Hari ini, ${formatNowShort()}`,
          },
        ],
      }
    })
  }

  function handleRequestRevision(milestoneId: string, note: string) {
    setProject((prev) => {
      const target = prev.milestones.find((m) => m.id === milestoneId)
      return {
        ...prev,
        revisionsUsed: Math.min(prev.revisionQuota, prev.revisionsUsed + 1),
        milestones: prev.milestones.map((m) =>
          m.id === milestoneId ? { ...m, status: 'Perlu revisi', clientFeedback: note } : m,
        ),
        approvals: [
          ...prev.approvals,
          {
            id: 'a-' + Date.now(),
            version: prev.agreementVersion,
            actor: 'Klien',
            action: `Meminta revisi pada ${target?.title ?? 'milestone'}: ${note}`,
            timestamp: `Hari ini, ${formatNowShort()}`,
          },
        ],
      }
    })
  }

  function handleRaiseDispute(milestoneId: string, reason: string) {
    setProject((prev) => {
      const target = prev.milestones.find((m) => m.id === milestoneId)
      return {
        ...prev,
        milestones: prev.milestones.map((m) =>
          m.id === milestoneId ? { ...m, status: 'Sengketa terbuka', clientFeedback: reason } : m,
        ),
        approvals: [
          ...prev.approvals,
          {
            id: 'a-' + Date.now(),
            version: prev.agreementVersion,
            actor: 'Klien',
            action: `Mengajukan perbedaan pendapat pada ${target?.title ?? 'milestone'}: ${reason}`,
            timestamp: `Hari ini, ${formatNowShort()}`,
          },
        ],
      }
    })
  }

  function handleSendMessage(text: string) {
    const ambiguous = detectAmbiguousPhrases(text)
    setProject((prev) => ({
      ...prev,
      messages: [
        ...prev.messages,
        {
          id: 'msg-' + Date.now(),
          sender: 'Klien',
          text,
          timestamp: formatNowShort(),
          ambiguousPhrases: ambiguous,
        },
      ],
    }))
  }

  function handleToggleOfferItem(id: string) {
    setProject((prev) => ({
      ...prev,
      offerItems: prev.offerItems.map((item) =>
        item.id === id ? { ...item, selected: !item.selected } : item,
      ),
    }))
  }

  function handleApproveOffer() {
    setProject((prev) => {
      const chosen = prev.offerItems.filter((item) => item.selected)
      const total = calculateSelectedOfferTotal(prev.offerItems)
      const status = chosen.length === prev.offerItems.length ? 'Disetujui semua' : 'Disetujui sebagian'
      const nextVersion = prev.offerVersion + 1

      return {
        ...prev,
        offerVersion: nextVersion,
        offerStatus: status,
        approvedAddonValue: total,
        agreementVersion: `v1.${nextVersion - 1}`,
        approvals: [
          ...prev.approvals,
          {
            id: 'a-' + Date.now(),
            version: `v1.${nextVersion - 1}`,
            actor: 'Klien',
            action: `Menyetujui penawaran tambahan (${chosen.map((c) => c.label).join(', ')}) sebesar ${formatRupiah(total)}.`,
            timestamp: `Hari ini, ${formatNowShort()}`,
          },
        ],
      }
    })
  }

  function handleRejectOffer() {
    setProject((prev) => ({
      ...prev,
      offerStatus: 'Ditolak',
      approvedAddonValue: 0,
      approvals: [
        ...prev.approvals,
        {
          id: 'a-' + Date.now(),
          version: prev.agreementVersion,
          actor: 'Klien',
          action: 'Menolak draf penawaran tambahan. Nilai proyek tetap sesuai kesepakatan awal.',
          timestamp: `Hari ini, ${formatNowShort()}`,
        },
      ],
    }))
  }

  function handleAskObserver(question: string) {
    setProject((prev) => {
      const remaining = Math.max(0, prev.revisionQuota - prev.revisionsUsed)
      const reply = answerFromProgressNotes(
        question,
        prev.progressUpdates,
        prev.baseValue,
        prev.approvedAddonValue,
        remaining,
      )
      return {
        ...prev,
        observerHistory: [{ ...reply, id: 'obs-' + Date.now(), timestamp: formatNowShort() }, ...prev.observerHistory],
      }
    })
  }

  function handleToggleInvite(candidateId: string) {
    setProject((prev) => ({
      ...prev,
      candidates: prev.candidates.map((cand) =>
        cand.id === candidateId ? { ...cand, invited: !cand.invited } : cand,
      ),
    }))
  }

  function handleCreateDraftProject(payload: {
    title: string
    budget: number
    deadline: string
    revisionQuota: number
  }) {
    setProject((prev) => ({
      ...prev,
      approvals: [
        ...prev.approvals,
        {
          id: 'a-' + Date.now(),
          version: 'draf',
          actor: 'Klien',
          action: `Menyimpan draf proyek baru "${payload.title}" (${formatRupiah(payload.budget)}, tenggat ${payload.deadline}, ${payload.revisionQuota} putaran revisi).`,
          timestamp: `Hari ini, ${formatNowShort()}`,
        },
      ],
    }))
  }

  function handleSaveProfile(profile: CustomerProfile) {
    setProject((prev) => ({ ...prev, profile }))
  }

  function handleResetDemo() {
    window.localStorage.removeItem(STORAGE_KEY)
    setProject(INITIAL_CUSTOMER_STATE)
  }

  const chosenOffers = project.offerItems.filter((item) => item.selected)

  return (
    <div className="tbc-app">
      <aside className="tbc-rail" aria-label="Menu workspace pelanggan">
        <div className="tbc-brand-row">
          <Link to="/" className="tbc-brand">
            trust<span>bridge</span>
          </Link>
        </div>

        <nav className="tbc-nav" aria-label="Bagian pelanggan">
          {NAV_ITEMS.map((item) => {
            const count =
              item.id === 'chat' ? pendingOfferCount : item.id === 'proyek' ? pendingReviewCount : 0
            return (
              <button
                key={item.id}
                type="button"
                className="tbc-nav-item"
                aria-current={activeTab === item.id ? 'page' : undefined}
                onClick={() => setActiveTab(item.id)}
              >
                <span>{item.label}</span>
                {count > 0 && <span className="tbc-nav-count">{count}</span>}
              </button>
            )
          })}
        </nav>

        <div className="tbc-mobile-meta">
          <Link to="/" className="font-bold text-[#0b5b98]">Beranda</Link>
          <Link to="/login" className="font-bold text-[#0b5b98]">Akun</Link>
          <button type="button" className="font-bold text-[#475569]" onClick={handleResetDemo}>
            Reset simulasi
          </button>
        </div>

        <div className="tbc-rail-footer">
          <Link to="/" className="tbc-rail-link">Kembali ke beranda</Link>
          <Link to="/login" className="tbc-rail-link">Halaman akun</Link>
          <button type="button" className="tbc-rail-link" onClick={handleResetDemo}>
            Reset data simulasi
          </button>
        </div>
      </aside>

      <div className="tbc-main">
        <header className="tbc-topbar">
          <div className="tbc-topbar-title">
            <h1>{currentNav.label}</h1>
            <p>{currentNav.subtitle}</p>
          </div>
          <div className="tbc-metrics" aria-label="Ringkasan nilai proyek">
            <div className="tbc-metric-chip">
              <span className="tbc-metric-icon" aria-hidden="true">
                <FileCheck2 size={15} strokeWidth={2.2} />
              </span>
              <div className="tbc-metric-copy">
                <span className="tbc-metric-label">Kesepakatan {project.agreementVersion}</span>
                <strong>{formatRupiah(totalApprovedValue)}</strong>
              </div>
            </div>
            <div className="tbc-metric-chip">
              <span className="tbc-metric-icon" aria-hidden="true">
                <RotateCcw size={15} strokeWidth={2.2} />
              </span>
              <div className="tbc-metric-copy">
                <span className="tbc-metric-label">Sisa revisi</span>
                <strong>{remainingRevisions}/{project.revisionQuota}</strong>
              </div>
            </div>
          </div>
        </header>

        <main className="tbc-content">
          {activeTab === 'chat' && (
            <ChatOfferTab
              project={project}
              onToggleConsent={(accepted) =>
                setProject((prev) => ({ ...prev, agentConsentAccepted: accepted }))
              }
              onSendMessage={handleSendMessage}
              onToggleOfferItem={handleToggleOfferItem}
              onApproveOffer={handleApproveOffer}
              onRejectOffer={handleRejectOffer}
              onOpenPdfPreview={() => setPdfOpen(true)}
            />
          )}

          {activeTab === 'proyek' && (
            <ProjectApprovalTab
              project={project}
              onFundMilestone={handleFundMilestone}
              onApproveMilestone={handleApproveMilestone}
              onRequestRevision={handleRequestRevision}
              onRaiseDispute={handleRaiseDispute}
            />
          )}

          {activeTab === 'pengamat' && (
            <ObserverPageTab project={project} onAskObserver={handleAskObserver} />
          )}

          {activeTab === 'kandidat' && (
            <CandidateFinderTab project={project} onToggleInvite={handleToggleInvite} />
          )}

          {activeTab === 'buat' && (
            <NewProjectTab onCreateDraftProject={handleCreateDraftProject} />
          )}

          {activeTab === 'profil' && (
            <CustomerProfileTab project={project} onSaveProfile={handleSaveProfile} />
          )}
        </main>
      </div>

      {pdfOpen && (
        <div
          className="tbc-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cust-pdf-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPdfOpen(false)
          }}
        >
          <div className="tbc-modal">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="cust-pdf-title" className="text-base font-extrabold text-[#0f172a]">
                  Pratinjau Dokumen Kesepakatan & Penawaran
                </h2>
                <p className="mt-1 text-xs text-[#475569]">
                  Simulasi PDF. Dokumen resmi hanya terbit dari versi yang disetujui kedua pihak.
                </p>
              </div>
              <button type="button" className="tbc-btn tbc-btn-secondary" onClick={() => setPdfOpen(false)}>
                Tutup
              </button>
            </div>

            <div className="grid gap-3 border-y border-[#e2e8f0] py-4 text-[13px]">
              <div className="flex flex-wrap justify-between gap-2">
                <span><strong>Kode proyek:</strong> {project.id} ({project.agreementVersion})</span>
                <span className="tbc-status tbc-status-warn">{project.offerStatus}</span>
              </div>
              <p className="m-0"><strong>Proyek:</strong> {project.title}</p>
              <p className="m-0"><strong>Freelancer:</strong> {project.freelancerLabel}</p>
              <p className="m-0"><strong>Nilai awal:</strong> {formatRupiah(project.baseValue)}</p>

              <table className="tbc-table mt-2">
                <thead>
                  <tr>
                    <th>Fitur tambahan</th>
                    <th>Rujukan</th>
                    <th>Biaya</th>
                  </tr>
                </thead>
                <tbody>
                  {chosenOffers.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="text-[#475569]">Tidak ada fitur tambahan yang dipilih.</td>
                    </tr>
                  ) : (
                    chosenOffers.map((item) => (
                      <tr key={item.id}>
                        <td>{item.label}</td>
                        <td>{item.clauseRef}</td>
                        <td>{formatRupiah(item.price)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>

              <div className="flex flex-wrap justify-between gap-2 pt-2">
                <span className="font-semibold text-[#334155]">
                  Tambahan terpilih: {formatRupiah(selectedOfferTotal)}
                </span>
                <strong className="text-base text-[#0f172a]">
                  Total proyek: {formatRupiah(project.baseValue + selectedOfferTotal)}
                </strong>
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" className="tbc-btn tbc-btn-secondary" onClick={() => window.print()}>
                Cetak / Simpan PDF
              </button>
              <button type="button" className="tbc-btn tbc-btn-primary" onClick={() => setPdfOpen(false)}>
                Selesai meninjau
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
