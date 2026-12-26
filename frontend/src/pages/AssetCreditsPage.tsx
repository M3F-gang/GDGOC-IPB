import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router-dom'
import { TrustBridgeLogo } from '@/components/brand/TrustBridgeLogo'
import { useOceanPage } from '@/lib/use-ocean-page'
import '@/styles/ocean.css'

export default function AssetCreditsPage() {
  useOceanPage('Kredit Aset | TrustBridge')

  return (
    <div className="tb-ocean min-h-svh">
      <div className="mx-auto max-w-[720px] px-4 py-10 sm:px-6">
        <TrustBridgeLogo />
        <h1 className="mt-8 text-[32px] leading-[1.1] font-extrabold tracking-[-0.03em] text-[#071E3D]">
          Kredit Aset
        </h1>
        <p className="mt-3 text-[15px] text-[#4B6584]">
          Catatan sumber visual yang dipakai pada halaman beranda dan onboarding TrustBridge.
        </p>

        <section className="mt-8 rounded-3xl border border-[#D2E6EE] bg-white p-6">
          <h2 className="text-[18px] font-bold text-[#0B2545]">Aset buatan sendiri</h2>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-[14px] text-[#0B2545]">
            <li>Logo TrustBridge (SVG geometris), gelombang paralaks, lapisan caustics, dan film grain dibuat prosedural dengan CSS dan SVG.</li>
            <li>Ikon dari lucide-react (lisensi ISC).</li>
          </ul>
        </section>

        <section className="mt-4 rounded-3xl border border-[#D2E6EE] bg-white p-6">
          <h2 className="text-[18px] font-bold text-[#0B2545]">Foto laut (opsional)</h2>
          <p className="mt-2 text-[14px] text-[#4B6584]">
            Belum ada foto pihak ketiga yang dipasang. Tampilan memakai gradien laut berlapis sebagai pengganti. Jika foto ditambahkan ke{' '}
            <span className="tb-mono text-[12px] font-semibold text-[#134074]">public/assets/ocean/</span>, sumber dan lisensinya dicatat di{' '}
            <span className="tb-mono text-[12px] font-semibold text-[#134074]">docs/ASSET_CREDITS.md</span>.
          </p>
        </section>

        <Link
          to="/"
          className="mt-8 inline-flex min-h-[44px] items-center gap-2 text-[14px] font-semibold text-[#134074] hover:text-[#0B2545]"
        >
          <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden="true" />
          Kembali ke beranda
        </Link>
      </div>
    </div>
  )
}
