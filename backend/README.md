# TrustBridge API

Backend menggunakan **PostgreSQL (Supabase)** melalui driver `pgx/v5/stdlib`. Untuk instalasi baru, salin `backend/.env.example` ke `backend/.env` lalu sesuaikan `DATABASE_URL`. Skrip PowerShell membaca file ini jika variabel belum diatur. Migrasi Goose (`001`–`017`) berjalan otomatis saat API dimulai. Untuk HTTPS gunakan `COOKIE_SECURE=true`.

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

## Upload Bukti Milestone (Supabase Storage)

Endpoint `POST /api/projects/{id}/milestones/{milestoneId}/proof/upload` menerima `multipart/form-data` dengan field `file` (wajib, maks. 10 MB) dan `evidence_note` (opsional, maks. 1.000 karakter). Backend memeriksa magic-byte file (`image/png`, `image/jpeg`, `image/webp`, `application/pdf`), mengunggahnya ke Supabase Storage bucket `SUPABASE_STORAGE_BUCKET` (default `milestone-evidence`), lalu menyimpan URL publiknya pada `project_milestones.evidence_url` dan mengubah status milestone menjadi `Menunggu tinjauan`.

Variabel environment yang diperlukan di `backend/.env`:

```env
SUPABASE_URL=https://<project-ref>.supabase.co
SUPABASE_SERVICE_ROLE_KEY=
SUPABASE_STORAGE_BUCKET=milestone-evidence
```

## Sinkronisasi Transaksi Crypto (Base Sepolia / Polygon Amoy)

Migrasi `017_crypto_escrow.sql` menambahkan kolom `tx_hash`, `wallet_address`, `chain_id`, dan `tx_verified_at` pada `project_milestones` beserta unique index parsial `(chain_id, LOWER(tx_hash)) WHERE tx_hash <> ''` untuk mencegah replay transaksi.

Endpoint `POST /api/projects/{id}/milestones/{milestoneId}/crypto/verify` memanggil `eth_getTransactionReceipt` ke RPC blockchain sebelum mengubah status milestone:

- **Chain didukung:** Base Sepolia (`84532`, default `https://sepolia.base.org`) dan Polygon Amoy (`80002`, default `https://rpc-amoy.polygon.technology`).
- **Action:** `fund` (`Menunggu pendanaan` → `Didanai (simulasi)`) atau `release` (`Menunggu tinjauan` → `Disetujui`).
- **Override RPC opsional:** `BASE_SEPOLIA_RPC_URL` dan `POLYGON_AMOY_RPC_URL`.

## Tes backend

Dari folder `TrustBridge/backend`, jalankan perintah berikut di PowerShell.

```powershell
..\.local\go\bin\go.exe test -count=1 -v ./...
```

Jika Go sudah ada di PATH, gunakan `go test -count=1 -v ./...`. Tes autentikasi memakai rute Gin dan kueri sqlc dengan simulasi database melalui go-sqlmock. Tes migrasi memeriksa penomoran berkas yang disertakan dalam aplikasi. Keduanya bisa berjalan tanpa server API atau MySQL aktif dan tidak menjalankan migrasi SQL.

## Instalasi lain

Folder .local khusus mesin pengembangan ini dan tidak masuk Git. Di mesin lain pasang Go sesuai go.mod, MySQL 8.0.30 dan Node.js. Buat database kosong milik pengguna aplikasi. Atur MYSQL_DSN ke DSN MySQL dengan parseTime=true. Untuk HTTP lokal saja set COOKIE_SECURE=false. Jalankan npm --prefix frontend ci dan perintah di atas. Di luar Windows jalankan go run . dari backend. Gunakan reverse proxy HTTPS untuk deployment, sajikan hanya dist sebagai file statis, dan pertahankan Host asli ketika meneruskan /api.

Goose menjalankan migrasi saat API dimulai. SQL berada di migrations dan queries.sql. Untuk membuat ulang db dari direktori backend jalankan ../.local/sqlc.exe generate atau sqlc generate dengan sqlc 1.30.0.

## Checkpoint repository dan Pengamat Klien

Freelancer dapat menghubungkan satu repository publik GitHub, GitLab, atau Bitbucket Cloud di halaman proyek. Sistem memeriksa akses publik dan mencatat commit branch default sebagai checkpoint awal. Setiap bukti milestone berikutnya mencatat commit terbaru dan membandingkannya dengan checkpoint sebelumnya. Jika pemeriksaan gagal, bukti tetap tersimpan dan checkpoint dapat diperiksa ulang melalui tombol di dashboard freelancer.

Setiap checkpoint juga menyimpan snapshot seluruh berkas repository pada commit tersebut di kolom `files_json`, sehingga daftar file dan isinya dapat dilacak dari checkpoint awal. Bila snapshot belum tersedia untuk checkpoint lama, backend mengambilnya saat Pengamat Klien pertama kali dipakai.

Pelanggan dan freelancer perlu menyetujui analisis repository melalui checkbox pada panel masing-masing. Setelah itu pelanggan dapat bertanya di Pengamat Klien. Gemini menggunakan tool calling untuk membaca checkpoint, seluruh berkas repository (`ambil_repository`), perubahan file, target milestone, dan catatan progres. Backend membatasi pemanggilan tool dan akses hanya ke proyek terkait.

Hasil menunjukkan commit, daftar seluruh berkas repository, perubahan file, dan batasan pemeriksaan. Snapshot dibatasi maksimal 5.000 berkas, 256 KB per berkas, dan total 2 MB isi teks; file biner hanya dicatat nama dan ukurannya. AI tidak menjalankan atau menguji program, dan persetujuan milestone tetap dilakukan pelanggan.

Repository publik masih dapat memuat rahasia. Backend menyaring beberapa nama file dan pola rahasia sebelum mengirim isi berkas ke Gemini, tetapi penyaringan ini tidak menjamin semua data sensitif terdeteksi. Gunakan repository yang memang aman untuk dibagikan.

API repository tersedia di `/api/projects/{id}/repository`, `/repository/ai-consent`, `/repository/observe`, `/repository/observations`, dan `/repository/checkpoints/{checkpoint}/retry`. Jawaban Pengamat Klien disimpan di tabel `repository_observer_answers` dan ditampilkan kembali setelah halaman dimuat ulang, lalu dihapus otomatis setelah 24 jam. Dokumentasi terperinci tersedia pada OpenAPI. Saat API dimulai, Goose menjalankan migrasi `009`, `010`, `011`, dan `012`.

## Analisis AI di chat

Buat kunci Gemini di [Google AI Studio](https://aistudio.google.com/apikey). Simpan di `backend/.env` dan mulai ulang backend dari terminal baru. Kredensial login Google terpisah. Skrip PowerShell mendahulukan variabel proses yang sudah terisi.

```env
GEMINI_API_KEY=
GEMINI_MODEL=gemini-3.5-flash-lite
AI_ENABLED=true
AI_MAX_TOOL_CALLS=5
AI_TIMEOUT_SECONDS=45
```

Tanpa kunci atau dengan `AI_ENABLED=false`, API tetap melayani chat dan login. Permintaan analisis baru mendapat HTTP 503. Batas waktu berlaku per percobaan (1 sampai 180 detik). Alur ini menggunakan lima slot tetap. Konfigurasi jumlah lain ditolak.

### Mencoba dari dua sesi

1. Pelanggan membuat proyek dengan formulir **Buat Proyek**. Isi ruang lingkup yang spesifik agar tersedia klausul. Undang satu freelancer dengan tarif aktif. Proyek lama yang hanya berisi nama belum memiliki dasar untuk dianalisis.
2. Buka **Chat & Penawaran** sebagai pelanggan dan **Chat Pelanggan** sebagai freelancer di profil browser terpisah. Centang persetujuan di kedua sisi. Persetujuan berlaku untuk satu versi kesepakatan dan dapat dicabut.
3. Kirim pesan pelanggan, misalnya "Ganti warna tombol dan tambahkan dashboard admin." Pilih **Analisis AI** dari salah satu sisi. Buka **Lihat alasan** untuk memeriksa rujukan.
4. Tinjau hasil sebelum membuat penawaran manual. Setiap fitur tambahan yang jelas dikenakan satu tarif dasar pada saat antrean dibuat. Item ambigu tetap tanpa harga. Keputusan, kuota revisi, nilai proyek dan dana tidak berubah karena analisis.

Sebelum pemrosesan eksternal, backend menyamarkan nama anggota yang dikenali, alamat surel, nomor telepon, akun dan URL. Penyaringan berbasis pola tidak menjamin semua informasi pribadi terdeteksi. Gunakan data fiktif untuk demo. Permintaan, hasil dan data alat tersimpan di MySQL. Log aplikasi hanya memuat metadata pekerjaan dan kesalahan umum.

### Kontrak dan antrean

Semua rute berikut relatif terhadap `/api/projects/{id}` dan memakai cookie sesi anggota.

- `GET /agreements/active` mengembalikan versi aktif, klausul dan kesiapan persetujuan. `PUT /ai-consent` menerima `{"version":"v1.0","accepted":true}`. Gunakan versi yang dikembalikan API.
- `POST /analyses` menerima `{"message_id":1}` untuk pesan pelanggan di proyek yang sama, atau `{"brief":"..."}` untuk klien lama. HTTP 202 mengembalikan `{"id":1}`. Permintaan bersamaan untuk pesan yang sama berbagi job aktif.
- `GET /analyses` memuat hasil terbaru per pesan versi aktif. `GET /analyses/{job}` memuat satu pekerjaan. `GET /analyses/{job}/events` mengirim status saat terhubung dan setiap kali progres berubah. Tutup EventSource saat `completed` atau `failed`. Klien memeriksa daftar setiap 2,5 detik untuk menemukan job dari pihak lain dan memulihkan hasil setelah koneksi putus.
- Worker memakai `FOR UPDATE SKIP LOCKED` saat mengambil pekerjaan dan melepas transaksi sebelum permintaan jaringan. Pekerjaan yang kehilangan worker dapat diambil setelah batas waktu ditambah 10 detik. Gangguan sementara mendapat maksimal dua percobaan ulang. Hasil alat yang sudah tersimpan dipakai kembali.
- Tiga fungsi baca yang tersedia untuk Gemini mengambil klausul dan tambahan disetujui, hingga 20 catatan revisi terakhir beserta kuota, dan tarif. Go memeriksa JSON, memvalidasi kode klausul, menghitung seluruh harga dalam satu operasi dan menyimpan draf `menunggu_tinjauan`. Periksa `analyses.state` dan `ai_tool_calls` untuk diagnosis. Data simulasi lama tetap di `analyses.result` dengan status `legacy`.

### Pengujian

Jalankan dari `backend` dengan Go di PATH. `go test ./...` menguji protokol SDK memakai server tiruan. Tes integrasi hanya berjalan jika `AI_TEST_DSN` menunjuk ke server MySQL uji di 127.0.0.1 tanpa nama database. Pengguna MySQL perlu hak membuat dan menghapus database uji. Tes membuat database unik, menjalankan Goose serta `testdata/ai_demo.sql`, lalu menghapus database itu. Data fiktif tidak dimuat oleh server aplikasi.

```powershell
$env:AI_TEST_DSN = 'pengguna:password@tcp(127.0.0.1:33316)/'
go test -count=1 ./...
go vet ./...
```

Tes browser opsional membutuhkan build frontend, modul Playwright yang dapat ditemukan Node dan Chromium. Gunakan `NODE_PATH` bila modul terpasang di luar repositori. Jika menggunakan Chrome lokal, set `CHROME_CHANNEL=chrome`.

```powershell
npm.cmd --prefix ../frontend run build
$env:AI_BROWSER_TEST = '1'
go test -count=1 -run TestAIChatBrowser .
```

Untuk smoke test model asli, siapkan `GEMINI_API_KEY` di lingkungan terminal. Perintah Go langsung tidak membaca file `.env`. Tes berikut mengirim contoh fiktif dan memakai kuota API.

```powershell
$env:AI_LIVE_TEST = '1'
go test -v -count=1 -run TestLiveGemini ./internal/ai
```
