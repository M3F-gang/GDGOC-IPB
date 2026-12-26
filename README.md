# TrustBridge

- [frontend](frontend/) berisi React, TypeScript, GSAP dan konfigurasi Vite.
- [backend](backend/README.md) berisi API Go, migrasi MySQL, query sqlc dan worker MySQL.
- Folder tersembunyi .local berisi alat pengembangan lokal. Folder ini diabaikan Git.

## Menjalankan aplikasi

Dari direktori TrustBridge, buka dua terminal PowerShell.

Aktifkan MySQL di Laragon dan atur koneksi MySQL di backend/.env sesuai backend/.env.example. Untuk backend gunakan `./backend/start-api.ps1`. Lihat panduan backend untuk instalasi di komputer baru.

Untuk frontend gunakan `npm.cmd --prefix frontend run dev -- --host 127.0.0.1`. Pada instalasi baru jalankan `npm.cmd --prefix frontend ci` terlebih dahulu.

Buka http://127.0.0.1:5173. Vite meneruskan permintaan API ke http://127.0.0.1:8080.

Jalankan `npm.cmd --prefix frontend run build` untuk membuat frontend/dist.


