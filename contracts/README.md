# Smart Contract Escrow Testnet (Base Sepolia)

Dua kontrak ini sengaja berdiri sendiri (tanpa import eksternal OpenZeppelin) agar bisa di-compile dan di-deploy langsung lewat **Remix IDE** di browser dalam satu klik. Hanya untuk **simulasi testnet** (tidak memiliki nilai uang asli).

- `MockUSDC.sol`: Token ERC-20 tiruan (`mUSDC`, 6 desimal). Deployer otomatis mendapat `1.000 mUSDC`, dan fungsi `mint(to, amount)` terbuka untuk testing (maks `10.000 mUSDC` per panggilan).
- `TrustBridgeEscrow.sol`: Escrow milestone sederhana yang menahan `mUSDC` dari klien lewat `deposit()` dan hanya bisa melepas dana ke wallet freelancer lewat `release()` oleh alamat klien penyetor.

## Cara Deploy lewat Remix IDE (5-10 menit)

1. Pastikan MetaMask berada di jaringan **Base Sepolia** (Chain ID `84532`) dan akun **klien** sudah memiliki sedikit ETH testnet untuk gas.
2. Buka [https://remix.ethereum.org](https://remix.ethereum.org).
3. Di File Explorer Remix, buat dua file baru: `MockUSDC.sol` dan `TrustBridgeEscrow.sol`, lalu salin isi file dari folder `contracts/` repositori ini.
4. Buka tab **Solidity Compiler** (ikon huruf S), pilih versi compiler **`0.8.20`** (atau lebih baru `0.8.x`), lalu klik **Compile MockUSDC.sol** dan **Compile TrustBridgeEscrow.sol**.
5. Buka tab **Deploy & Run Transactions**:
   - Ubah **Environment** ke **Injected Provider - MetaMask**.
   - Pastikan akun yang terpilih adalah akun **klien** di jaringan **Base Sepolia (84532)**.
6. Deploy **`MockUSDC`** terlebih dahulu:
   - Pilih contract `MockUSDC`, klik **Deploy**, lalu konfirmasi di MetaMask.
   - Setelah sukses, salin alamat kontrak `MockUSDC` dari bagian **Deployed Contracts**.
7. Deploy **`TrustBridgeEscrow`**:
   - Pilih contract `TrustBridgeEscrow`.
   - Di kolom constructor `tokenAddress`, tempel alamat kontrak **`MockUSDC`** yang baru saja disalin.
   - Klik **Deploy**, lalu konfirmasi di MetaMask.
   - Salin alamat kontrak `TrustBridgeEscrow`.
8. Masukkan kedua alamat kontrak publik tersebut ke file `frontend/.env` (salin dari `frontend/.env.example`):
   ```env
   VITE_USDC_CONTRACT_ADDRESS=0x...alamat_MockUSDC...
   VITE_ESCROW_CONTRACT_ADDRESS=0x...alamat_TrustBridgeEscrow...
   VITE_BASE_SEPOLIA_RPC_URL=https://sepolia.base.org
   ```
9. Restart dev server frontend (`npm --prefix frontend run dev`) agar Vite membaca variabel `.env` baru.

## Pengingat Testing

- Akun **klien** dan **freelancer** harus memakai **alamat wallet yang berbeda** (kontrak menolak `deposit()` bila alamat klien sama dengan alamat freelancer).
- Minta freelancer login, klik **Hubungkan Wallet** di dashboard `/freelancer` (alamat wallet tersimpan otomatis ke database), lalu kembali ke akun klien untuk menjalankan alur: **Cetak mUSDC (opsional) -> Approve -> Deposit -> Kirim Bukti -> Setujui & Cairkan (`release()`)**.
- Bila database di-reset dari nol sehingga ID milestone lama terpakai lagi di kontrak yang sama, deploy ulang `TrustBridgeEscrow` baru agar ID milestone mulai bersih lagi.
