# TrustBridge

Platform perantara proyek *freelance* pengembangan website berbasis *AI Agent* dan *escrow* simulasi dengan kendali penuh manusia (*human-in-the-loop*). Dibangun untuk **Tech League GDGoC IPB 2026** (Cabang *Software Development*) oleh tim **Politeknik Negeri Malang**.

## Fitur Utama

- **Kesepakatan & Milestone:** Mencatat ruang lingkup, klausul, tenggat, batas revisi, dan pembagian nilai per milestone dengan riwayat persetujuan berversi yang tidak ditimpa.
- **Upload Bukti via Supabase Storage:** Freelancer dapat mengunggah file/gambar bukti milestone (PNG, JPG, WebP, PDF hingga 10 MB) ke bucket `milestone-evidence` dengan validasi magic-byte.
- **Sinkronisasi Transaksi & Smart Contract V2 (Testnet):** Verifikasi wallet & `tx_hash` on-chain melalui RPC Base Sepolia (`84532`) / Polygon Amoy (`80002`) dengan proteksi anti-replay serta kontrak escrow `contracts/TrustBridgeEscrowV2.sol`.
- **Chat Proyek Dua Arah (*Live*):** Percakapan terintegrasi antara pelanggan dan *freelancer* (`/pelanggan` ↔ `/freelancer`) yang tersimpan di PostgreSQL dan tersinkronisasi otomatis (plus sinyal Supabase Realtime opsional), lengkap dengan deteksi kata ambigu.
- **Penawaran Tambahan Transparan:** Pelanggan dapat meninjau, memilih sebagian fitur tambahan, menolak, atau mempratinjau dokumen penawaran sebelum nilai proyek berubah.
- **Halaman Pengamat Klien:** Ringkasan progres dalam bahasa awam yang hanya menjawab berdasarkan catatan resmi proyek.
- **Pencarian Kandidat & Buat Proyek:** Pencocokan kebutuhan proyek dengan profil kandidat beserta alasan kecocokannya, serta penyusunan draf proyek baru sebelum kesepakatan dimulai.
- **Admin Control Tower (`/admin`):** Pemantauan sengketa, ringkasan bukti, audit otorisasi, dan log observabilitas eksekusi AI (`RunLog`).
- **Autentikasi & Otorisasi Berbasis Sesi:** Login/registrasi dengan cookie `HttpOnly` (`tb_session`), dukungan Login Google untuk pelanggan, dan validasi keanggotaan proyek pada endpoint backend.
- **Worker Antrean & Dokumen PDF:** Antrean analisis berbasis PostgreSQL (`FOR UPDATE SKIP LOCKED`) dengan *Server-Sent Events* (SSE) serta pembuatan PDF proyek.

## Tech Stack

| Lapisan | Teknologi |
| --- | --- |
| **Frontend** | React 19, TypeScript, Vite 8, Tailwind CSS v4, TanStack React Query, React Router, GSAP, Lucide React |
| **Backend** | Go (`go1.27.5`), Gin, `pgx/v5/stdlib`, `slog`, Goose (migrasi), sqlc, Maroto v2 (PDF) |
| **Database & Storage** | PostgreSQL (Supabase) + Supabase Storage (`milestone-evidence`) |
| **Smart Contracts & RPC** | Solidity (`contracts/TrustBridgeEscrowV2.sol`), Base Sepolia (`84532`) & Polygon Amoy (`80002`) JSON-RPC |
| **API Spec** | OpenAPI (`/openapi.yaml`) |

## Prasyarat Sistem

- **Node.js** 20+ dan **npm**
- **Go** sesuai `backend/go.mod` (`1.27.5`)
- **PostgreSQL 15+** / project **Supabase**
- **Git**

## Environment Variables

Salin `backend/.env.example` menjadi `backend/.env`, lalu sesuaikan nilainya:

```env
DATABASE_URL=postgres://postgres.<ref>:<password>@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres?sslmode=require
COOKIE_SECURE=false
SUPABASE_URL=https://<ref>.supabase.co
SUPABASE_SERVICE_ROLE_KEY=
SUPABASE_STORAGE_BUCKET=milestone-evidence
BASE_SEPOLIA_RPC_URL=https://sepolia.base.org
POLYGON_AMOY_RPC_URL=https://rpc-amoy.polygon.technology
```

| Variabel | Wajib | Keterangan |
| --- | --- | --- |
| `DATABASE_URL` | Ya | Connection string PostgreSQL / Supabase (gunakan URI Session Pooler atau Direct). |
| `COOKIE_SECURE` | Tidak | `false` untuk HTTP lokal; wajib `true` pada deployment HTTPS. |
| `SUPABASE_URL` | Untuk upload | URL project Supabase (mis. `https://<ref>.supabase.co`). |
| `SUPABASE_SERVICE_ROLE_KEY` | Untuk upload | Service role key server-side (jangan pernah diekspos ke frontend). |
| `SUPABASE_STORAGE_BUCKET` | Tidak | Nama bucket upload bukti (default: `milestone-evidence`). |
| `BASE_SEPOLIA_RPC_URL` | Tidak | RPC Base Sepolia `84532` (default: `https://sepolia.base.org`). |
| `POLYGON_AMOY_RPC_URL` | Tidak | RPC Polygon Amoy `80002` (default: `https://rpc-amoy.polygon.technology`). |

## Cara Menjalankan (Getting Started)

1. **Clone repositori**
   ```bash
   git clone https://github.com/M3F-gang/GDGOC-IPB.git
   cd GDGOC-IPB
   ```

2. **Siapkan database PostgreSQL / Supabase**
   Buat project Supabase (atau database PostgreSQL lokal) dan salin URI koneksinya. Jika memakai fitur upload bukti, buat bucket publik bernama `milestone-evidence` di Supabase Storage (limit 10 MB; tipe `image/png`, `image/jpeg`, `image/webp`, `application/pdf`).

3. **Konfigurasi dan jalankan Backend (Terminal 1)**
   Salin `backend/.env.example` ke `backend/.env` dan isi `DATABASE_URL` (serta `SUPABASE_*` jika memakai upload bukti). Migrasi Goose (`001`–`024`) berjalan otomatis saat API dimulai.
   ```powershell
   ./backend/start-api.ps1
   ```
   *(Di Linux/macOS: `cd backend && go run .` dengan environment variable sudah diekspor.)*

4. **Install dan jalankan Frontend (Terminal 2)**
   *(Opsional: salin `frontend/.env.example` ke `frontend/.env` untuk mengisi alamat kontrak Base Sepolia dan `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` publishable key.)*
   ```powershell
   npm.cmd --prefix frontend ci
   npm.cmd --prefix frontend run dev -- --host 127.0.0.1
   ```

5. **Akses aplikasi**
   - Halaman Utama: `http://127.0.0.1:5173/`
   - Masuk / Daftar: `http://127.0.0.1:5173/login`
   - Workspace Pelanggan: `http://127.0.0.1:5173/pelanggan`
   - Dashboard Freelancer: `http://127.0.0.1:5173/freelancer`
   - Admin Control Tower: `http://127.0.0.1:5173/admin`
   - Backend API: `http://127.0.0.1:8080/api/health` (spesifikasi OpenAPI: `/openapi.yaml`)

6. **Build produksi Frontend**
   ```powershell
   npm.cmd --prefix frontend run build
   ```

## Contoh Penggunaan

Alur uji singkat dua arah (Pelanggan ↔ Freelancer):

1. Buka `/login`, daftar atau masuk sebagai **Pelanggan biasa**.
2. Buka `/pelanggan` → tab **Chat & Penawaran**, buat proyek chat baru lalu undang email akun **Freelancer**.
3. Kirim pesan (misalnya *"Halo, sekalian tambah katalog produk ya."*) — sistem menandai kata ambigu **`sekalian`**.
4. Masuk sebagai **Freelancer** di browser/window lain → buka `/freelancer` → menu **Chat Pelanggan**.
5. Pesan pelanggan langsung muncul secara sinkron; balas pesan untuk menguji alur dua arah.

Contoh panggilan API langsung:

```bash
# Cek status backend & database
curl http://127.0.0.1:8080/api/health

# Ambil pesan proyek (memerlukan cookie sesi tb_session anggota proyek)
curl -b cookies.txt "http://127.0.0.1:8080/api/projects/1/messages?after=0"
```

## Analisis pesan dengan Gemini

Tambahkan `GEMINI_API_KEY` di `backend/.env` dan mulai ulang API. Model bawaan menggunakan Gemini 3.5 Flash-Lite. Buat proyek dengan klausul dan satu freelancer. Setelah pelanggan dan freelancer menyetujui penggunaan AI di chat, keduanya dapat menganalisis pesan pelanggan dan melihat draf yang sama melalui SSE.

Lihat [panduan AI dan pengujian](backend/README.md#analisis-ai-di-chat) untuk konfigurasi lengkap, pengujian dua sesi, dan batasan penggunaan data.

## Akun Demo (Demo Credentials)

Seluruh akun demo menggunakan data sintetis/fiktif. **[ISI DENGAN AKUN DEMO AKTIF SETELAH DEPLOYMENT SELESAI]**

| Peran | Email | Kata Sandi |
| --- | --- | --- |
| Pelanggan biasa | `[isi_email_demo_pelanggan]` | `[isi_password_demo]` |
| Freelancer | `[isi_email_demo_freelancer]` | `[isi_password_demo]` |

## Lisensi & Ucapan Terima Kasih

- **Tim Pengembang (Politeknik Negeri Malang):** Muhammad Aqil Azami, Febryan Akhmad Taajuddin, Mochammad Yunan Helmi Affandi, Muhammad Anka Reza.
- **Lisensi:** Proyek ini dikembangkan untuk kompetisi **Tech League GDGoC IPB 2026**. Hak cipta kode sepenuhnya milik tim pengembang.
- **Pustaka Utama:** React, Vite, Tailwind CSS, TanStack Query, Radix UI, Lucide Icons, GSAP, Go, Gin, Goose, sqlc, dan Maroto v2.
- **Penggunaan Data:** Seluruh profil, percakapan contoh, dan transaksi pada prototipe menggunakan data fiktif sesuai ketentuan kompetisi dan prinsip UU Pelindungan Data Pribadi.
