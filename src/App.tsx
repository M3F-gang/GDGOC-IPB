import { useLayoutEffect, useRef } from 'react'
import { animateLanding } from './motion'
import Login from './Login'
import Freelancer from './Freelancer'
import { currentProfile } from './accounts'
import './App.css'

const features = [
  ['✓', 'Kesepakatan', 'Scope, biaya, tenggat, dan jatah revisi.'],
  ['◎', 'Milestone', 'Nilai dan status per tahap.'],
  ['Rp', 'Escrow simulasi', 'Pendanaan dan pelepasan dicatat.'],
  ['AI', 'Analisis permintaan', 'Revisi, tambahan, atau perlu klarifikasi.'],
  ['+', 'Penawaran tambahan', 'Dihitung dari tarif freelancer.'],
  ['≡', 'Riwayat sengketa', 'Bukti dan keputusan tersimpan.'],
]
const steps = [
  ['1', 'Sepakati', 'Kedua pihak menyetujui versi yang sama.'],
  ['2', 'Danai', 'Pendanaan milestone disimulasikan.'],
  ['3', 'Kerjakan', 'Freelancer mengunggah bukti.'],
  ['4', 'Tinjau', 'Klien setujui, minta revisi, atau sengketa.'],
]
const differences = [
  ['01', 'vs Rekber manual', 'Ditambah analisis kesepakatan dan bukti.'],
  ['02', 'vs Pengelola proyek', 'Milestone terhubung dengan persetujuan dan pembayaran simulasi.'],
  ['03', 'vs Chatbot umum', 'Membaca data proyek dan menyimpan riwayat keputusan.'],
]
const roles = [
  ['A', 'Penasihat freelancer', 'Memilah permintaan dan menyusun draf.'],
  ['B', 'Pengamat bagi klien', 'Menjawab progres dari catatan kerja.'],
  ['C', 'Pencari kandidat', 'Mencocokkan freelancer beserta alasannya.'],
]
const questions = [
  ['Apakah ada uang sungguhan yang ditahan?', 'Tidak. Semua pencatatan dana di prototipe ini berupa simulasi.'],
  ['Apakah AI bisa melepas dana?', 'Tidak. AI membantu meninjau permintaan. Klien yang memutuskan apakah hasil kerja sudah sesuai kesepakatan.'],
  ['Dari mana biaya tambahan dihitung?', 'Draf menggunakan tarif freelancer untuk pekerjaan di luar lingkup awal. Kedua pihak perlu menyetujui biaya sebelum pekerjaan dimulai.'],
]
const stats = [['2', 'peran pengguna'], ['4', 'langkah transaksi'], ['3', 'klasifikasi permintaan'], ['Rp0', 'dana nyata ditampung']]

function Cards({ items }: { items: string[][] }) {
  return <div className="cards">
    {items.map(([icon, title, description]) => (
      <article key={title}>
        <span className="badge">{icon}</span>
        <h3>{title}</h3>
        <p>{description}</p>
      </article>
    ))}
  </div>
}

function Offer() {
  return <aside className="offer" aria-label="Contoh analisis permintaan">
    <blockquote>“Kak, ganti warna tombol dan hurufnya ya. Sekalian tambah dashboard admin sama pembayaran online.”</blockquote>
    {['Ganti warna tombol', 'Ganti jenis huruf', 'Dashboard admin · Rp500.000', 'Pembayaran online · Rp750.000'].map((item, i) => (
      <div className="row" key={item}>{item}
        {i < 2 ? <b>Revisi</b> : <b className="extra">Tambahan</b>}
      </div>
    ))}
    <div className="total">
      <div>Draf penawaran<strong>Rp1.250.000</strong></div>
      <small>Menunggu persetujuan</small>
    </div>
  </aside>
}

export default function App() {
  const path = location.pathname.replace(/\/$/, '')
  if (path === '/login') return <Login />
  if (path === '/freelancer') return <Freelancer />
  return <Landing />
}

function Landing() {
  const root = useRef<HTMLDivElement>(null)
  const profile = currentProfile()
  useLayoutEffect(() => animateLanding(root.current!), [])


  return <div ref={root} id="atas">
    <header>
      <div className="strip"><div className="wrap flex"><span>Prototipe Tech League 2026</span><span>Politeknik Negeri Malang</span></div></div>
      <nav className="wrap flex">
        <a className="logo" href="#atas">trust<span>bridge</span></a>
        <div className="links"><a href="#fitur">Fitur</a><a href="#cara-kerja">Cara Kerja</a><a href="#faq">FAQ</a></div>
        <a className="account" href="/login">{profile?.name || 'Masuk'}</a>
      </nav>
      <p className="notice">Escrow simulasi: tidak ada dana nyata yang ditampung.</p>
    </header>
    <main>
      <section className="hero blue">
        <div className="wrap intro">
          <div className="copy">
            <h1><span>Revisi atau</span> <span>tambahan?</span> <span>Pastikan jelas.</span></h1>
            <p>Sepakati lingkup, biaya, dan bukti kerja proyek website dalam satu tempat, dibantu AI Agent.</p>
          </div>
          <Offer />
        </div>
        <div className="stats">{stats.map(([value, label]) => <div key={label}><strong>{value}</strong>{label}</div>)}</div>
      </section>
      <section className="wrap block" id="fitur">
        <p className="label">— Fitur —</p>
        <h2>Satu ruang proyek, dari kesepakatan sampai selesai</h2>
        <Cards items={features} />
      </section>
      <section className="blue block" id="cara-kerja">
        <div className="wrap">
          <p className="label">— Cara kerja</p>
          <h2>Empat langkah, keputusan tetap di tangan Anda</h2>
          <Cards items={steps} />
        </div>
      </section>
      <section className="wrap block">
        <p className="label">— Pembeda —</p>
        <h2>Bukan sekadar rekber atau chatbot</h2>
        <Cards items={differences} />
      </section>
      <section className="grey block"><div className="wrap">
        <p className="label">— Tiga peran AI —</p>
        <h2>Satu agen untuk dua sisi</h2>
        <Cards items={roles} />
      </div></section>
      <section className="wrap block" id="faq">
        <p className="label">— FAQ —</p>
        <h2>Pertanyaan umum</h2>
        {questions.map(([question, answer]) => <details key={question}>
          <summary>{question}</summary>
          <p>{answer}</p>
        </details>)}
      </section>
    </main>
    <footer>
      <h2>Mulai dengan kesepakatan yang jelas</h2>
      <p>TrustBridge · Tech League 2026</p>
    </footer>

  </div>
}


