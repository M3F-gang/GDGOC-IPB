import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useAccountAction, useProfile } from './accounts'
import {
  formatChatTime,
  useMyProjects,
  useProjectMessages,
  useSendProjectMessage,
} from './lib/chatApi'
import './Freelancer.css'

type Section = 'proyek' | 'cari' | 'chat' | 'pendapatan'
type Category = 'Semua' | 'Company Profile' | 'Landing Page' | 'Web App' | 'Toko Online'

interface OpenProject {
  id: number
  name: string
  client: string
  category: Exclude<Category, 'Semua'>
  budget: number
  deadline: string
  revisionsTotal: number
  scope: string
}

interface FreelancerProfile {
  name: string
  skills: string
  rate: number
}

interface Milestone {
  id: number
  title: string
  amount: number
  status: 'Dikerjakan' | 'Menunggu Tinjauan' | 'Disetujui'
  proof?: string
}

interface ChatMessage {
  id: number
  sender: 'klien' | 'freelancer'
  text: string
  time: string
}

interface Project {
  id: number
  name: string
  client: string
  budget: number
  revisionsLeft: number
  revisionsTotal: number
  escrowStatus: string
  milestones: Milestone[]
  messages: ChatMessage[]
}

const initialProjects: Project[] = [
  {
    id: 1,
    name: 'Website Profil Perusahaan (5 Halaman)',
    client: 'PT Maju Bersama',
    budget: 2000000,
    revisionsLeft: 2,
    revisionsTotal: 2,
    escrowStatus: 'Didanai (Simulasi)',
    milestones: [
      { id: 1, title: 'Desain & 5 Halaman Statis', amount: 1200000, status: 'Disetujui', proof: 'https://demo.trustbridge.local/v1' },
      { id: 2, title: 'Responsif Mobile & Uji Browser', amount: 800000, status: 'Dikerjakan' },
    ],
    messages: [
      { id: 1, sender: 'klien', text: 'Halo kak, untuk halaman profil sudah oke ya.', time: '10:12' },
      { id: 2, sender: 'freelancer', text: 'Siap Pak, saat ini lanjut tahap responsif mobile.', time: '10:15' },
      { id: 3, sender: 'klien', text: 'Kak, ganti warna tombol dan hurufnya ya. Sekalian tambah dashboard admin sama pembayaran online.', time: '14:20' },
    ],
  },
  {
    id: 2,
    name: 'Landing Page UMKM Kopi',
    client: 'Kopi Nusantara',
    budget: 1200000,
    revisionsLeft: 1,
    revisionsTotal: 2,
    escrowStatus: 'Didanai (Simulasi)',
    milestones: [
      { id: 1, title: 'Desain & Katalog Produk', amount: 1200000, status: 'Dikerjakan' },
    ],
    messages: [
      { id: 1, sender: 'klien', text: 'Tolong fotonya dibuat lebih terang ya kak.', time: 'Kemarin' },
    ],
  },
]

const openProjectsData: OpenProject[] = [
  {
    id: 101,
    name: 'Website Klinik Gigi Sehat',
    client: 'Klinik Dentis',
    category: 'Company Profile',
    budget: 2500000,
    deadline: '14 Hari',
    revisionsTotal: 2,
    scope: 'Beranda, Layanan, Profil Dokter, Kontak, dan Peta Lokasi.',
  },
  {
    id: 102,
    name: 'Katalog Online Batik Solo',
    client: 'Batik Sekar',
    category: 'Toko Online',
    budget: 3500000,
    deadline: '21 Hari',
    revisionsTotal: 3,
    scope: 'Katalog produk, filter ukuran/motif, dan keranjang belanja.',
  },
  {
    id: 103,
    name: 'Dashboard Monitoring Inventaris',
    client: 'CV Logistik Jaya',
    category: 'Web App',
    budget: 4500000,
    deadline: '30 Hari',
    revisionsTotal: 2,
    scope: 'Login admin, tabel stok barang, dan grafik keluar-masuk.',
  },
]

function formatRp(n: number) {
  return 'Rp' + n.toLocaleString('id-ID')
}

export default function Freelancer() {
  const { data: account } = useProfile()
  const accountAction = useAccountAction()
  const [section, setSection] = useState<Section>('proyek')
  const [editingProfile, setEditingProfile] = useState(false)
  const [flProfile, setFlProfile] = useState<FreelancerProfile>({
    name: '',
    skills: 'React, TypeScript, UI Web',
    rate: 500000,
  })
  const displayName = flProfile.name || account?.name || 'Freelancer Demo'

  const [projects, setProjects] = useState<Project[]>(initialProjects)
  const [openProjects, setOpenProjects] = useState<OpenProject[]>(openProjectsData)
  const [categoryFilter, setCategoryFilter] = useState<Category>('Semua')
  const [activeId, setActiveId] = useState<number>(1)
  const [proofInput, setProofInput] = useState('')
  const [chatInput, setChatInput] = useState('')
  const [chatError, setChatError] = useState('')
  const [analyzedMsg, setAnalyzedMsg] = useState<string | null>(null)
  const [apiProjectId, setApiProjectId] = useState<number | null>(null)

  const apiProjectsQuery = useMyProjects(Boolean(account))
  const apiProjects = apiProjectsQuery.data ?? []
  const resolvedApiProjectId = account ? (apiProjectId ?? apiProjects[0]?.id ?? null) : null
  const usingLiveChat = resolvedApiProjectId !== null
  const liveMessagesQuery = useProjectMessages(resolvedApiProjectId)
  const sendLiveMessage = useSendProjectMessage()
  const chatEndRef = useRef<HTMLDivElement>(null)
  const displayedMessageCount = usingLiveChat
    ? (liveMessagesQuery.data?.length ?? 0)
    : (projects.find(p => p.id === activeId) || projects[0]).messages.length

  useEffect(() => {
    if (section === 'chat') {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
    }
  }, [section, displayedMessageCount, resolvedApiProjectId])

  const activeProject = projects.find(p => p.id === activeId) || projects[0]

  function saveProfile(e: FormEvent) {
    e.preventDefault()
    setEditingProfile(false)
  }

  function submitProof(e: FormEvent, milestoneId: number) {
    e.preventDefault()
    if (!proofInput.trim()) return
    setProjects(prev => prev.map(p => p.id !== activeProject.id ? p : {
      ...p,
      milestones: p.milestones.map(m => m.id === milestoneId ? { ...m, status: 'Menunggu Tinjauan', proof: proofInput.trim() } : m),
    }))
    setProofInput('')
  }

  async function sendMessage(e: FormEvent) {
    e.preventDefault()
    const body = chatInput.trim()
    if (!body) return
    setChatError('')
    if (usingLiveChat && resolvedApiProjectId !== null) {
      try {
        await sendLiveMessage.mutateAsync({ projectId: resolvedApiProjectId, body })
        setChatInput('')
      } catch (err) {
        setChatError(err instanceof Error ? err.message : 'Gagal mengirim pesan.')
      }
      return
    }
    const nextMsg: ChatMessage = { id: Date.now(), sender: 'freelancer', text: body, time: 'Baru saja' }
    setProjects(prev => prev.map(p => p.id !== activeProject.id ? p : { ...p, messages: [...p.messages, nextMsg] }))
    setChatInput('')
  }

  function takeProject(op: OpenProject) {
    const newProj: Project = {
      id: op.id,
      name: op.name,
      client: op.client,
      budget: op.budget,
      revisionsLeft: op.revisionsTotal,
      revisionsTotal: op.revisionsTotal,
      escrowStatus: 'Menunggu Pendanaan',
      milestones: [{ id: 1, title: 'Tahap 1: ' + op.scope.slice(0, 35) + '…', amount: op.budget, status: 'Dikerjakan' }],
      messages: [{ id: 1, sender: 'klien', text: `Halo, silakan tinjau scope proyek ${op.name}.`, time: 'Baru saja' }],
    }
    setProjects(prev => [newProj, ...prev])
    setOpenProjects(prev => prev.filter(item => item.id !== op.id))
    setActiveId(op.id)
    setSection('proyek')
  }

  const doneCount = activeProject.milestones.filter(m => m.status === 'Disetujui').length
  const progressPct = Math.round((doneCount / activeProject.milestones.length) * 100)
  const filteredOpen = categoryFilter === 'Semua' ? openProjects : openProjects.filter(p => p.category === categoryFilter)

  const totalReleased = projects.flatMap(p => p.milestones).filter(m => m.status === 'Disetujui').reduce((s, m) => s + m.amount, 0)
  const totalEscrow = projects.flatMap(p => p.milestones).filter(m => m.status !== 'Disetujui').reduce((s, m) => s + m.amount, 0)

  return <div className="fl-layout">
    <aside className="fl-sidebar">
      <div className="fl-side-top">
        <a href="/" className="label">TrustBridge</a>
        <span className="fl-role-tag">Freelancer</span>
      </div>

      <div className="fl-profile-box">
        {editingProfile ? (
          <form onSubmit={saveProfile} className="fl-profile-form">
            <label>Nama<input value={displayName} onChange={e => setFlProfile({ ...flProfile, name: e.target.value })} required /></label>
            <label>Keahlian<input value={flProfile.skills} onChange={e => setFlProfile({ ...flProfile, skills: e.target.value })} required /></label>
            <label>Tarif Fitur (Rp)<input type="number" value={flProfile.rate} onChange={e => setFlProfile({ ...flProfile, rate: Number(e.target.value) || 0 })} required /></label>
            <button type="submit">Simpan</button>
          </form>
        ) : (
          <>
            <strong>{displayName}</strong>
            <small>{flProfile.skills}</small>
            <small>Tarif dasar: {formatRp(flProfile.rate)}</small>
            <button type="button" className="fl-edit-btn" onClick={() => setEditingProfile(true)}>Edit Profil</button>
          </>
        )}
      </div>

      <nav className="fl-nav" aria-label="Navigasi Freelancer">
        <button className={section === 'proyek' ? 'active' : ''} onClick={() => setSection('proyek')}>Proyek Saya</button>
        <button className={section === 'cari' ? 'active' : ''} onClick={() => setSection('cari')}>Cari Proyek</button>
        <button className={section === 'chat' ? 'active' : ''} onClick={() => setSection('chat')}>Chat Pelanggan</button>
        <button className={section === 'pendapatan' ? 'active' : ''} onClick={() => setSection('pendapatan')}>Pendapatan Simulasi</button>
      </nav>

      <div className="fl-side-foot">
        {account ? <button onClick={() => accountAction.mutate({ type: 'logout' })}>Keluar</button> : <a href="/login">Masuk Akun</a>}
      </div>
    </aside>

    <main className="fl-content">
      {section === 'proyek' && <>
        <div className="fl-project-tabs">
          {projects.map(p => (
            <button key={p.id} className={p.id === activeProject.id ? 'active' : ''} onClick={() => setActiveId(p.id)}>
              {p.name}
            </button>
          ))}
        </div>

        <section className="fl-card">
          <small>Klien: {activeProject.client} · {activeProject.escrowStatus}</small>
          <h1>{activeProject.name}</h1>
          <p className="fl-meta">Nilai: <strong>{formatRp(activeProject.budget)}</strong> · Sisa Revisi: <strong>{activeProject.revisionsLeft}/{activeProject.revisionsTotal}</strong></p>

          <div className="fl-progress-wrap">
            <small>Progres Milestone: {doneCount}/{activeProject.milestones.length} Disetujui ({progressPct}%)</small>
            <div className="fl-progress-bar"><div className="fl-progress-fill" style={{ width: `${progressPct}%` }} /></div>
          </div>

          <div className="fl-list">
            {activeProject.milestones.map(m => (
              <div key={m.id} className="fl-item">
                <div className="fl-item-head">
                  <div><strong>{m.id}. {m.title}</strong><span> ({formatRp(m.amount)})</span></div>
                  <span className="fl-pill">{m.status}</span>
                </div>
                {m.proof && <small>Bukti: {m.proof}</small>}
                {m.status === 'Dikerjakan' && (
                  <form className="fl-inline-form" onSubmit={e => submitProof(e, m.id)}>
                    <input type="url" placeholder="Tempel link bukti hasil..." value={proofInput} onChange={e => setProofInput(e.target.value)} required />
                    <button type="submit">Kirim Bukti</button>
                  </form>
                )}
              </div>
            ))}
          </div>
        </section>
      </>}

      {section === 'cari' && <>
        <div className="fl-filter-row">
          {(['Semua', 'Company Profile', 'Landing Page', 'Web App', 'Toko Online'] as Category[]).map(cat => (
            <button key={cat} className={categoryFilter === cat ? 'active' : ''} onClick={() => setCategoryFilter(cat)}>{cat}</button>
          ))}
        </div>

        <div className="fl-open-grid">
          {filteredOpen.map(op => (
            <article key={op.id} className="fl-open-card">
              <span className="fl-cat-badge">{op.category}</span>
              <h3>{op.name}</h3>
              <small>Klien: {op.client} · Tenggat: {op.deadline}</small>
              <p>{op.scope}</p>
              <strong>{formatRp(op.budget)} · Jatah {op.revisionsTotal}x revisi</strong>
              <button type="button" onClick={() => takeProject(op)}>Tinjau & Ambil Proyek</button>
            </article>
          ))}
          {filteredOpen.length === 0 && <p>Belum ada proyek terbuka untuk kategori ini.</p>}
        </div>
      </>}

      {section === 'chat' && <section className="fl-card">
        <div className="fl-chat-head">
          <div className="fl-chat-title-group">
            <h2>{usingLiveChat ? `Chat Proyek (#${resolvedApiProjectId})` : `Chat: ${activeProject.client}`}</h2>
            <span className={usingLiveChat ? 'fl-live-pill is-live' : 'fl-live-pill'}>
              {usingLiveChat ? 'Live' : 'Simulasi'}
            </span>
          </div>
          {usingLiveChat ? (
            <select aria-label="Pilih proyek chat server" value={resolvedApiProjectId ?? ''} onChange={e => { setApiProjectId(Number(e.target.value)); setAnalyzedMsg(null) }}>
              {apiProjects.map(p => <option key={p.id} value={p.id}>#{p.id} · {p.name}</option>)}
            </select>
          ) : (
            <select aria-label="Pilih proyek simulasi" value={activeProject.id} onChange={e => { setActiveId(Number(e.target.value)); setAnalyzedMsg(null) }}>
              {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          )}
        </div>

        {chatError && <p role="alert" className="fl-error-banner">{chatError}</p>}
        {account && apiProjectsQuery.isError && (
          <p role="alert" className="fl-error-banner">
            {apiProjectsQuery.error instanceof Error ? apiProjectsQuery.error.message : 'Gagal memuat proyek dari server.'}
          </p>
        )}

        <div className="fl-chat-box" aria-live="polite">
          {usingLiveChat ? (
            liveMessagesQuery.isError ? (
              <p role="alert" className="fl-error-banner">
                {liveMessagesQuery.error instanceof Error ? liveMessagesQuery.error.message : 'Gagal memuat pesan dari server.'}
              </p>
            ) : liveMessagesQuery.isPending ? (
              <p className="fl-sub">Memuat pesan dari server...</p>
            ) : (liveMessagesQuery.data ?? []).length === 0 ? (
              <p className="fl-sub">Belum ada pesan pada proyek ini. Tulis pesan pertama di bawah.</p>
            ) : (
              (liveMessagesQuery.data ?? []).map(msg => {
                const isSelf = msg.sender_id === account?.id
                return (
                  <div key={msg.id} className={`fl-msg ${isSelf ? 'freelancer' : 'klien'}`}>
                    <p>{msg.body}</p>
                    <div className="fl-msg-foot">
                      <small>{isSelf ? `${msg.sender_name} (Anda)` : msg.sender_name} · {formatChatTime(msg.created_at)}</small>
                      {!isSelf && (
                        <button type="button" className="fl-analyze-btn" onClick={() => setAnalyzedMsg(msg.body)}>
                          Analisis AI
                        </button>
                      )}
                    </div>
                  </div>
                )
              })
            )
          ) : (
            activeProject.messages.map(msg => (
              <div key={msg.id} className={`fl-msg ${msg.sender}`}>
                <p>{msg.text}</p>
                <div className="fl-msg-foot">
                  <small>{msg.time}</small>
                  {msg.sender === 'klien' && (
                    <button type="button" className="fl-analyze-btn" onClick={() => setAnalyzedMsg(msg.text)}>
                      Analisis AI
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
          <div ref={chatEndRef} />
        </div>

        {analyzedMsg && <div className="fl-ai-box">
          <strong>Hasil Analisis AI Agent:</strong>
          <p className="fl-sub">Pesan: “{analyzedMsg}”</p>
          <ul>
            <li>Ganti warna & huruf: <b>Revisi</b> (Masuk jatah revisi)</li>
            <li>Dashboard admin & pembayaran online: <b>Pekerjaan Tambahan</b> (Estimasi tarif: {formatRp(flProfile.rate * 2)})</li>
          </ul>
          <button type="button" className="fl-ai-close" onClick={() => setAnalyzedMsg(null)}>Tutup Analisis</button>
        </div>}

        <form className="fl-inline-form" onSubmit={sendMessage}>
          <input
            aria-label="Tulis balasan ke pelanggan"
            placeholder="Tulis balasan ke pelanggan..."
            value={chatInput}
            onChange={e => setChatInput(e.target.value)}
            required
          />
          <button type="submit" disabled={sendLiveMessage.isPending}>
            {sendLiveMessage.isPending ? 'Mengirim...' : 'Kirim'}
          </button>
        </form>
      </section>}

      {section === 'pendapatan' && <section className="fl-card">
        <h2>Ringkasan Pendapatan Simulasi</h2>
        <div className="fl-earn-grid">
          <div className="fl-earn-box"><span>Dana Dilepas (Disetujui)</span><strong>{formatRp(totalReleased)}</strong></div>
          <div className="fl-earn-box"><span>Tertahan di Escrow Simulasi</span><strong>{formatRp(totalEscrow)}</strong></div>
        </div>
      </section>}
    </main>
  </div>
}
