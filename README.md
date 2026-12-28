# TrustBridge

Platform perantara proyek *freelance* pengembangan website berbasis *AI Agent* dan *escrow* simulasi dengan kendali penuh manusia (*human-in-the-loop*). Dibangun untuk **Tech League GDGoC IPB 2026** (Cabang *Software Development*) oleh tim **Politeknik Negeri Malang**.

## Fitur Utama

- **Kesepakatan & Milestone:** Mencatat ruang lingkup, klausul, tenggat, batas revisi, dan pembagian nilai per milestone dengan riwayat persetujuan yang tidak ditimpa.
- **Chat Proyek Dua Arah (*Live*):** Percakapan terintegrasi antara pelanggan dan *freelancer* (`/pelanggan` ↔ `/freelancer`) yang tersimpan di MySQL dan tersinkronisasi otomatis, lengkap dengan deteksi kata ambigu.
- **Penawaran Tambahan Transparan:** Pelanggan dapat meninjau, memilih sebagian fitur tambahan, menolak, atau mempratinjau dokumen penawaran sebelum nilai proyek berubah.
- **Halaman Pengamat Klien:** Ringkasan progres dalam bahasa awam yang hanya menjawab berdasarkan catatan resmi proyek.
- **Pencarian Kandidat & Buat Proyek:** Pencocokan kebutuhan proyek dengan profil kandidat beserta alasan kecocokannya, serta penyusunan draf proyek baru sebelum kesepakatan dimulai.
- **Admin Control Tower (`/admin`):** Ringkasan pemantauan sengketa, audit otorisasi, dan observabilitas agen.
- **Autentikasi & Otorisasi Berbasis Sesi:** Login/registrasi dengan cookie `HttpOnly` (`tb_session`) dan validasi keanggotaan proyek pada endpoint backend.
- **Worker Antrean & Dokumen PDF:** Antrean analisis berbasis MySQL (`FOR UPDATE SKIP LOCKED`) dengan *Server-Sent Events* (SSE) serta pembuatan PDF proyek.

## Tech Stack

| Lapisan | Teknologi |
| --- | --- |
| **Frontend** | React 19, TypeScript, Vite 8, Tailwind CSS v4, TanStack React Query, React Router, GSAP, Lucide React |
| **Backend** | Go (`go1.27.5`), Gin, `slog`, Goose (migrasi), sqlc, Maroto v2 (PDF) |
| **Database** | MySQL 8.x (`utf8mb4`, `parseTime=true`) |
| **API Spec** | OpenAPI (`/openapi.yaml`) |

## Prasyarat Sistem

- **Node.js** 20+ dan **npm**
- **Go** sesuai `backend/go.mod` (`1.27.5`)
- **MySQL** 8.0+ (lokal atau Laragon di `127.0.0.1:3306`)
- **Git**

## Environment Variables

Salin `backend/.env.example` menjadi `backend/.env`, lalu sesuaikan nilainya:

```env
MYSQL_DSN=username:password@tcp(127.0.0.1:3306)/trustbridge?parseTime=true&charset=utf8mb4
COOKIE_SECURE=false
```

| Variabel | Wajib | Keterangan |
| --- | --- | --- |
| `MYSQL_DSN` | Ya | DSN koneksi MySQL dengan `parseTime=true&charset=utf8mb4`. |
| `COOKIE_SECURE` | Tidak | `false` untuk HTTP lokal; wajib `true` pada deployment HTTPS. |

## Cara Menjalankan (Getting Started)

1. **Clone repositori**
   ```bash
   git clone https://github.com/M3F-gang/GDGOC-IPB.git
   cd GDGOC-IPB
   ```

2. **Siapkan database MySQL**
   Buat database kosong bernama `trustbridge` dengan collation `utf8mb4_unicode_ci`:
   ```sql
   CREATE DATABASE trustbridge CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```

3. **Konfigurasi dan jalankan Backend (Terminal 1)**
   Salin `backend/.env.example` ke `backend/.env` dan isi `MYSQL_DSN`. Migrasi Goose (`001_init.sql` dan `002_messages.sql`) berjalan otomatis saat API dimulai.
   ```powershell
   ./backend/start-api.ps1
   ```
   *(Di Linux/macOS: `cd backend && go run .` dengan environment variable sudah diekspor.)*

4. **Install dan jalankan Frontend (Terminal 2)**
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
