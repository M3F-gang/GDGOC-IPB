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

## Login Google untuk pelanggan

1. Buka [Google Auth Platform](https://console.cloud.google.com/auth/clients), atur branding dan audiens, lalu buat OAuth Client ID dengan jenis **Web application**. Jika aplikasi masih dalam mode pengujian, daftarkan email penguji sesuai pengaturan audiens.
2. Di **Authorized JavaScript origins**, tambahkan `http://localhost` dan `http://localhost:5173`. Jika memakai `http://127.0.0.1:5173`, daftarkan juga origin tersebut. Untuk produksi, daftarkan origin HTTPS aplikasi. Alur popup ini memakai callback JavaScript tanpa redirect URI.
3. Isi `GOOGLE_CLIENT_ID` di `backend/.env` dengan Client ID dari Google, misalnya `GOOGLE_CLIENT_ID=1234567890-abc.apps.googleusercontent.com`. Client secret tidak diperlukan.
4. Mulai ulang API dengan `./backend/start-api.ps1` dari folder TrustBridge. Goose akan membuat tabel `google_accounts`. Jalankan `npm.cmd --prefix frontend run dev -- --host localhost` lalu buka [halaman masuk](http://localhost:5173/login). Jika Client ID kosong, tombol Google disembunyikan dan login kata sandi tetap tersedia.

Tombol Google tersedia di halaman masuk umum dan pendaftaran pelanggan. API memeriksa tanda tangan token, penerbit, Client ID, waktu kedaluwarsa, nonce dan status verifikasi email. Identitas Google disimpan berdasarkan `sub`. Pelanggan baru langsung memperoleh akun khusus Google. Untuk email pelanggan yang sudah terdaftar, pengguna harus mengonfirmasi kata sandi TrustBridge saat pertama kali menautkan akun. Admin dan freelancer tetap memakai kata sandi. Lihat [panduan Google](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid).

## Profil freelancer

Pelanggan dan freelancer masuk melalui `/login`. Freelancer yang baru mendaftar atau belum memiliki profil jasa akan diarahkan ke `/freelancer/profil`. Endpoint `PUT /api/freelancer/profile` menyimpan keahlian, tarif dasar per fitur dalam rupiah, deskripsi jasa sepanjang 20–1.000 karakter, dan URL portofolio HTTP atau HTTPS. Validasi hanya memeriksa format tautan. Setelah penyimpanan berhasil, profil langsung aktif dan dapat diubah dari dashboard.

Jika profil belum lengkap, `GET /api/me` tidak memuat objek `freelancer`, akses API proyek ditolak dan akun belum bisa menerima undangan. Ketentuan ini berlaku juga untuk akun freelancer lama. Data proyek sebelumnya tetap tersimpan.

## Tes backend

Dari folder `TrustBridge/backend`, jalankan perintah berikut di PowerShell.

```powershell
..\.local\go\bin\go.exe test -count=1 -v ./...
```

Jika Go sudah ada di PATH, gunakan `go test -count=1 -v ./...`. Tes autentikasi memakai rute Gin dan kueri sqlc dengan simulasi database melalui go-sqlmock. Tes migrasi memeriksa penomoran berkas yang disertakan dalam aplikasi. Keduanya bisa berjalan tanpa server API atau MySQL aktif dan tidak menjalankan migrasi SQL.

## Instalasi lain

Folder .local khusus mesin pengembangan ini dan tidak masuk Git. Di mesin lain pasang Go sesuai go.mod, MySQL 8.0.30 dan Node.js. Buat database kosong milik pengguna aplikasi. Atur MYSQL_DSN ke DSN MySQL dengan parseTime=true. Untuk HTTP lokal saja set COOKIE_SECURE=false. Jalankan npm --prefix frontend ci dan perintah di atas. Di luar Windows jalankan go run . dari backend. Gunakan reverse proxy HTTPS untuk deployment, sajikan hanya dist sebagai file statis, dan pertahankan Host asli ketika meneruskan /api.

Goose menjalankan migrasi saat API dimulai. SQL berada di migrations dan queries.sql. Untuk membuat ulang db dari direktori backend jalankan ../.local/sqlc.exe generate atau sqlc generate dengan sqlc 1.30.0.

## Antrean MySQL

Tabel analyses menyimpan brief dan hasil. Worker mengambil pekerjaan dengan FOR UPDATE SKIP LOCKED, lalu menyimpan hasil dan menandai progres 100 dalam satu transaksi singkat. Jika transaksi gagal, pekerjaan tetap menunggu dengan progres 0. SSE mengirim status sampai selesai.

## Alur

- Daftar atau masuk lewat React. Cookie tb_session HttpOnly berlaku tujuh hari secara default. Opsi “Ingat saya selama 30 hari” memperpanjang sesi login pengguna menjadi 30 hari. POST /api/logout menghapus sesi. Akun demo di browser tidak diimpor.
- Pelanggan membuat proyek dengan POST /api/projects dan menambahkan freelancer terdaftar lewat POST /api/projects/{id}/members menggunakan email.
- Anggota dapat membaca daftar proyek mereka, mengunduh /api/projects/{id}/pdf dan membuat pekerjaan dengan POST /api/projects/{id}/analyses berisi brief.
- Gunakan id dari respons 202 sebagai job di /api/projects/{id}/analyses/{job}/events. EventSource mendengarkan event progress dan menutup koneksi ketika progress mencapai 100. Jika pekerjaan sudah selesai, stream langsung mengirim hasil akhir. Worker di worker.go menghitung kata sebagai simulasi lokal. Belum ada penyedia AI eksternal.
- Lihat /openapi.yaml untuk bentuk payload. Log HTTP dan worker menggunakan slog.



