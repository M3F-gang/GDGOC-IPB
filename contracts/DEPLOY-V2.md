# TrustBridge Escrow V2

Jalankan dari folder contracts di PowerShell dengan Node 26 dan MetaMask.

~~~powershell
npm.cmd ci
npm.cmd test
npm.cmd run deploy:local
~~~

Buka http://127.0.0.1:8745 di browser MetaMask. Gunakan Base Sepolia (84532) atau Polygon Amoy (80002) dengan gas testnet. Deploy MockUSDC atau masukkan kontrak MockUSDC 6 desimal yang sudah diverifikasi. Masukkan alamat mediator tim yang berbeda dari pelanggan dan freelancer. Deploy Escrow V2. Catat kedua hash, alamat dan deployment block. Jangan memasukkan private key ke aplikasi.

API menjalankan Goose sampai migrasi 024 pada startup. Jalankan SQL yang dihasilkan halaman deploy di database tim setelah memeriksa chain, token dan mediator. Hanya satu deployment V2 aktif per jaringan. Simpan konfigurasi V1 untuk transaksi lama. V2 membaca alamat dari escrow_contracts. Kontrak V1 tidak mendapat kemampuan dispute dan refund.

Gunakan VITE_SUPABASE_ANON_KEY berupa publishable key di frontend dan SUPABASE_SERVICE_ROLE_KEY hanya di backend. Rotasi secret lama yang pernah disalin ke frontend. Gunakan bucket privat SUPABASE_STORAGE_BUCKET. Isi GOOGLE_CLIENT_ID, DATABASE_URL, SUPABASE_URL, GEMINI_API_KEY dan AI_ENABLED=true. BASE_SEPOLIA_RPC_URL dan POLYGON_AMOY_RPC_URL digunakan backend. Frontend mendukung VITE_BASE_SEPOLIA_RPC_URL dan VITE_POLYGON_AMOY_RPC_URL. Restart kedua server.

## Uji manual

1. Verifikasi alamat kedua akun di menu wallet. Tetapkan satu freelancer per milestone. Setujui versi baru yang mencantumkan kurs demo. Gunakan tiga milestone masing-masing Rp800.000 atau 50 mUSDC. Siapkan token di wallet pelanggan.
2. Pilih jaringan dan kunci persyaratan. Periksa alamat penerima dan nominal sebelum approve dan deposit. Tunggu dua konfirmasi. Jika browser terputus, tunggu rekonsiliasi server sebelum mencoba lagi.
3. Kedua pihak memberi izin analisis bukti dan ringkasan di tiap versi. Unggah PNG, JPEG, WebP atau PDF maks. 10 MB. Tinjau referensi laporan dan progres. Log AI tersedia di /admin.
4. Cairkan milestone pertama sebagai pelanggan. Buka sengketa pada dua lainnya. Di /admin ambil kasus, periksa bukti dan ringkasan, tulis alasan, lalu tandatangani refund untuk kasus kedua dan release untuk kasus ketiga dengan wallet mediator. Periksa event dan saldo akhir di explorer. AI tidak menandatangani transaksi.
5. Jalankan ulang untuk jaringan kedua. Jangan memindahkan deposit V1 ke V2 secara otomatis. Untuk tes integrasi gunakan AI_TEST_DSN dengan PostgreSQL lokal terisolasi postgres://tb_test@127.0.0.1:55439/postgres?sslmode=disable dan go test ./... dari backend.
