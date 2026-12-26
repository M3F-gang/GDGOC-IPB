# TrustBridge API

Gunakan database khusus TrustBridge pada server PostgreSQL Anda. Salin backend/.env.example ke backend/.env lalu sesuaikan DATABASE_URL. Skrip PowerShell membaca file ini jika variabel belum diatur. Migrasi berjalan otomatis saat API dimulai. Untuk HTTPS gunakan COOKIE_SECURE=true.

Dari direktori TrustBridge, jalankan di dua terminal PowerShell.

```powershell
./backend/start-api.ps1
```

```powershell
npm.cmd --prefix frontend run dev -- --host 127.0.0.1
```

Buka http://127.0.0.1:5173/login. Vite meneruskan /api dan /openapi.yaml ke Gin pada 127.0.0.1:8080. Gunakan origin yang sama untuk frontend dan API. Spesifikasi OpenAPI berformat JSON yang kompatibel dengan YAML.

## Instalasi lain

Folder .local khusus mesin pengembangan ini dan tidak masuk Git. Di mesin lain pasang Go sesuai go.mod, PostgreSQL 17 dan Node.js. Buat database kosong milik pengguna aplikasi. Atur DATABASE_URL ke URL koneksi PostgreSQL. Untuk HTTP lokal saja set COOKIE_SECURE=false. Jalankan npm --prefix frontend ci dan perintah di atas. Di luar Windows jalankan go run . dari backend. Gunakan reverse proxy HTTPS untuk deployment, sajikan hanya dist sebagai file statis, dan pertahankan Host asli ketika meneruskan /api.

Goose dan River menjalankan migrasi saat API dimulai. SQL berada di migrations dan queries.sql. Untuk membuat ulang db dari direktori backend jalankan ../.local/sqlc.exe generate atau sqlc generate dengan sqlc 1.30.0.

## Alur

- Daftar atau masuk lewat React. Cookie tb_session HttpOnly berlaku tujuh hari. POST /api/logout menghapus sesi. Akun demo di browser tidak diimpor.
- Pelanggan membuat proyek dengan POST /api/projects dan menambahkan freelancer terdaftar lewat POST /api/projects/{id}/members menggunakan email.
- Anggota dapat membaca daftar proyek mereka, mengunduh /api/projects/{id}/pdf dan membuat pekerjaan dengan POST /api/projects/{id}/analyses berisi brief.
- Gunakan id dari respons 202 sebagai job di /api/projects/{id}/analyses/{job}/events. EventSource mendengarkan event progress dan menutup koneksi ketika progress mencapai 100. Jika pekerjaan sudah selesai, stream langsung mengirim hasil akhir. Worker di projects.go menghitung kata sebagai simulasi lokal. Belum ada penyedia AI eksternal.
- Lihat /openapi.yaml untuk bentuk payload. Log HTTP dan River menggunakan slog.


