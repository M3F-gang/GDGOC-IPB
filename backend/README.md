# TrustBridge API

Gunakan database khusus TrustBridge pada server MySQL 8.0.30 Laragon di 127.0.0.1 port 3306. Untuk instalasi baru, salin backend/.env.example ke backend/.env lalu sesuaikan MYSQL_DSN. Skrip PowerShell membaca file ini jika variabel belum diatur. Migrasi berjalan otomatis saat API dimulai. Untuk HTTPS gunakan COOKIE_SECURE=true.

Dari direktori TrustBridge, jalankan di dua terminal PowerShell.

```powershell
./backend/start-api.ps1
```

```powershell
npm.cmd --prefix frontend run dev -- --host 127.0.0.1
```

Buka http://127.0.0.1:5173/login. Vite meneruskan /api dan /openapi.yaml ke Gin pada 127.0.0.1:8080. Gunakan origin yang sama untuk frontend dan API. Spesifikasi OpenAPI berformat JSON yang kompatibel dengan YAML.

## Instalasi lain

Folder .local khusus mesin pengembangan ini dan tidak masuk Git. Di mesin lain pasang Go sesuai go.mod, MySQL 8.0.30 dan Node.js. Buat database kosong milik pengguna aplikasi. Atur MYSQL_DSN ke DSN MySQL dengan parseTime=true. Untuk HTTP lokal saja set COOKIE_SECURE=false. Jalankan npm --prefix frontend ci dan perintah di atas. Di luar Windows jalankan go run . dari backend. Gunakan reverse proxy HTTPS untuk deployment, sajikan hanya dist sebagai file statis, dan pertahankan Host asli ketika meneruskan /api.

Goose menjalankan migrasi saat API dimulai. SQL berada di migrations dan queries.sql. Untuk membuat ulang db dari direktori backend jalankan ../.local/sqlc.exe generate atau sqlc generate dengan sqlc 1.30.0.

## Antrean MySQL

Tabel analyses menyimpan brief dan hasil. Worker mengambil pekerjaan dengan FOR UPDATE SKIP LOCKED, lalu menyimpan hasil dan menandai progres 100 dalam satu transaksi singkat. Jika transaksi gagal, pekerjaan tetap menunggu dengan progres 0. SSE mengirim status sampai selesai.

## Alur

- Daftar atau masuk lewat React. Cookie tb_session HttpOnly berlaku tujuh hari. POST /api/logout menghapus sesi. Akun demo di browser tidak diimpor.
- Pelanggan membuat proyek dengan POST /api/projects dan menambahkan freelancer terdaftar lewat POST /api/projects/{id}/members menggunakan email.
- Anggota dapat membaca daftar proyek mereka, mengunduh /api/projects/{id}/pdf dan membuat pekerjaan dengan POST /api/projects/{id}/analyses berisi brief.
- Gunakan id dari respons 202 sebagai job di /api/projects/{id}/analyses/{job}/events. EventSource mendengarkan event progress dan menutup koneksi ketika progress mencapai 100. Jika pekerjaan sudah selesai, stream langsung mengirim hasil akhir. Worker di worker.go menghitung kata sebagai simulasi lokal. Belum ada penyedia AI eksternal.
- Lihat /openapi.yaml untuk bentuk payload. Log HTTP dan worker menggunakan slog.



