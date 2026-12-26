# Kredit Aset TrustBridge

Catatan sumber aset visual untuk halaman Home (`/`) dan Onboarding (`/onboarding`).

## Aset buatan sendiri (tanpa pihak ketiga)

| Aset | Cara pembuatan |
| --- | --- |
| `TrustBridgeLogo` | SVG geometris: jembatan lengkung ganda dan satu garis ombak |
| `OceanCausticsLayer` | CSS `radial-gradient` dan keyframes, plus film grain SVG `feTurbulence` |
| `ParallaxWaveDivider` | SVG tiga lapis dengan `framer-motion` (`useScroll`, `useTransform`) |
| Ikon | `lucide-react` (ISC) |

## Foto laut (opsional, belum terpasang)

Foto belum diunduh. Komponen `OceanBackdropImage` otomatis menyembunyikan gambar yang tidak ada dan memakai gradien laut berlapis, sehingga tampilan tetap utuh.

Nama file yang dibaca (letakkan di `frontend/public/assets/ocean/`):

| File | Dipakai di | Kata kunci pencarian (Unsplash / Pexels) |
| --- | --- | --- |
| `hero-ocean-surface.webp` | Hero beranda | `aerial ocean surface calm`, `minimal sea texture teal` |
| `onboarding-horizon.webp` | Panel kiri onboarding | `calm ocean horizon dawn navy`, `foggy sea horizon minimal` |
| `abyss-water-light.webp` | Latar bagian alur agen | `underwater caustics dark`, `deep sea light rays minimal` |

Pilih foto landscape minimal 1600px tanpa orang, teks, atau logo.

## Catatan unduhan pihak ketiga

Setiap foto yang ditambahkan wajib dicatat di bawah ini.

| File | URL sumber | Fotografer | Lisensi |
| --- | --- | --- | --- |
| (belum ada) | | | |
