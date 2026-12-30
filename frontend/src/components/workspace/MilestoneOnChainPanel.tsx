import { useState } from 'react'
import {
  useConnect,
  useConnection,
  useConnectors,
  usePublicClient,
  useReadContract,
  useSwitchChain,
  useWriteContract,
} from 'wagmi'
import type { Address } from 'viem'
import { CheckCircle2, ExternalLink, RefreshCw, ShieldCheck, Wallet } from 'lucide-react'
import { mockUsdcAbi, trustBridgeEscrowAbi } from '../../lib/web3Abis'
import {
  BASE_SEPOLIA_CHAIN_ID,
  chainLabel,
  ESCROW_CONTRACT_ADDRESS,
  formatUsdcUnits,
  formatWeb3Error,
  isEscrowConfigured,
  parseUsdcUnits,
  shortenAddress,
  suggestedUsdcFromIdr,
  txExplorerUrl,
  USDC_CONTRACT_ADDRESS,
} from '../../lib/web3Config'
import { useVerifyMilestoneTx } from '../../lib/workspaceApi'
import './web3.css'

type VerifiedBadgeProps = {
  txHash?: string
  chainId?: number
  walletAddress?: string
}

export function MilestoneTxBadge({ txHash, chainId, walletAddress }: VerifiedBadgeProps) {
  if (!txHash) return null
  return (
    <div className="tbw-onchain-box">
      <div className="tbw-onchain-head">
        <strong>
          <CheckCircle2 size={14} className="text-[#047857]" aria-hidden="true" />
          Terverifikasi On-Chain
        </strong>
        <span className="tbw-chain-pill">{chainLabel(chainId)}</span>
      </div>
      <a
        href={txExplorerUrl(chainId, txHash)}
        target="_blank"
        rel="noreferrer"
        className="tbw-tx-link tbw-mono"
      >
        Tx {shortenAddress(txHash)}
        <ExternalLink size={12} aria-hidden="true" />
      </a>
      {walletAddress && (
        <p className="tbw-note">
          Pengirim: <span className="tbw-mono">{shortenAddress(walletAddress)}</span>
        </p>
      )}
    </div>
  )
}

type ActionPanelProps = {
  projectId: number
  milestoneId: number
  milestoneAmountIdr: number
  milestoneStatus: string
  freelancerWallet?: string
  existingTxHash?: string
  existingChainId?: number
  onVerified: (message: string) => void
}

export default function MilestoneOnChainPanel({
  projectId,
  milestoneId,
  milestoneAmountIdr,
  milestoneStatus,
  freelancerWallet = '',
  existingTxHash = '',
  existingChainId = 0,
  onVerified,
}: ActionPanelProps) {
  const [usdcInput, setUsdcInput] = useState(() => suggestedUsdcFromIdr(milestoneAmountIdr))
  const [stepMsg, setStepMsg] = useState('')
  const [errorMsg, setErrorMsg] = useState('')
  const [working, setWorking] = useState(false)
  const [pendingVerify, setPendingVerify] = useState<{
    txHash: string
    walletAddress: string
    action: 'fund' | 'release'
  } | null>(null)

  const connection = useConnection()
  const connectors = useConnectors()
  const connectMut = useConnect()
  const switchChainMut = useSwitchChain()
  const writeContractMut = useWriteContract()
  const publicClient = usePublicClient({ chainId: BASE_SEPOLIA_CHAIN_ID })
  const verifyMut = useVerifyMilestoneTx()

  const address = connection.address
  const isConnected = connection.isConnected && Boolean(address)
  const wrongChain = isConnected && connection.chainId !== BASE_SEPOLIA_CHAIN_ID

  const escrowQuery = useReadContract({
    abi: trustBridgeEscrowAbi,
    address: ESCROW_CONTRACT_ADDRESS ?? undefined,
    functionName: 'getEscrow',
    args: [BigInt(milestoneId)],
    chainId: BASE_SEPOLIA_CHAIN_ID,
    query: {
      enabled: isEscrowConfigured && milestoneId > 0,
    },
  })

  const escrowRecord = escrowQuery.data
    ? {
        client: escrowQuery.data[0],
        freelancer: escrowQuery.data[1],
        amount: escrowQuery.data[2],
        released: escrowQuery.data[3],
      }
    : null

  const normalizedFreelancer = freelancerWallet.trim().toLowerCase()
  const isSameWallet =
    Boolean(address) &&
    Boolean(normalizedFreelancer) &&
    address!.toLowerCase() === normalizedFreelancer
  const alreadyFundedOnChain = Boolean(escrowRecord && escrowRecord.amount > 0n)
  const isClientDepositor =
    Boolean(escrowRecord && address) &&
    escrowRecord!.client.toLowerCase() === address!.toLowerCase()

  async function handleConnectQuick() {
    setErrorMsg('')
    const connector =
      connectors.find((c) => c.id.toLowerCase().includes('metamask') || c.name.toLowerCase().includes('metamask')) ??
      connectors[0]
    if (!connector) {
      setErrorMsg('Ekstensi MetaMask tidak ditemukan di browser.')
      return
    }
    try {
      await connectMut.mutateAsync({ connector, chainId: BASE_SEPOLIA_CHAIN_ID })
    } catch (err) {
      setErrorMsg(formatWeb3Error(err, 'Gagal menghubungkan MetaMask.'))
    }
  }

  async function handleSwitchChain() {
    setErrorMsg('')
    try {
      await switchChainMut.mutateAsync({ chainId: BASE_SEPOLIA_CHAIN_ID })
    } catch (err) {
      setErrorMsg(formatWeb3Error(err, 'Gagal beralih ke jaringan Base Sepolia.'))
    }
  }

  async function verifyOnServer(txHash: string, walletAddress: string, action: 'fund' | 'release') {
    setStepMsg('Memverifikasi transaksi ke server backend...')
    try {
      await verifyMut.mutateAsync({
        projectId,
        milestoneId,
        tx_hash: txHash,
        wallet_address: walletAddress,
        chain_id: BASE_SEPOLIA_CHAIN_ID,
        action,
      })
      setPendingVerify(null)
      setStepMsg('')
      void escrowQuery.refetch()
      onVerified(
        action === 'fund'
          ? `Pendanaan on-chain terverifikasi (tx ${shortenAddress(txHash)}).`
          : `Pelepasan dana on-chain terverifikasi (tx ${shortenAddress(txHash)}).`,
      )
    } catch (err) {
      setPendingVerify({ txHash, walletAddress, action })
      setStepMsg('')
      setErrorMsg(
        `${formatWeb3Error(err, 'Verifikasi backend gagal.')} Transaksi Anda tetap tercatat; klik Verifikasi Ulang agar tidak membayar gas dua kali.`,
      )
    }
  }

  async function handleFundOnChain() {
    if (!address || !USDC_CONTRACT_ADDRESS || !ESCROW_CONTRACT_ADDRESS || !publicClient) return
    const amountUnits = parseUsdcUnits(usdcInput)
    if (!amountUnits) {
      setErrorMsg('Masukkan jumlah mUSDC yang valid (lebih dari 0, maks 6 angka desimal).')
      return
    }
    if (!normalizedFreelancer) {
      setErrorMsg('Freelancer belum menghubungkan wallet. Minta freelancer klik Hubungkan Wallet di halaman /freelancer.')
      return
    }
    if (isSameWallet) {
      setErrorMsg('Gunakan alamat wallet berbeda antara akun klien dan akun freelancer.')
      return
    }

    setWorking(true)
    setErrorMsg('')
    try {
      setStepMsg('Memeriksa izin token mUSDC (allowance)...')
      const currentAllowance = await publicClient.readContract({
        abi: mockUsdcAbi,
        address: USDC_CONTRACT_ADDRESS,
        functionName: 'allowance',
        args: [address, ESCROW_CONTRACT_ADDRESS],
      })

      if (currentAllowance < amountUnits) {
        setStepMsg('Konfirmasi approve mUSDC di MetaMask...')
        const approveHash = await writeContractMut.mutateAsync({
          abi: mockUsdcAbi,
          address: USDC_CONTRACT_ADDRESS,
          functionName: 'approve',
          args: [ESCROW_CONTRACT_ADDRESS, amountUnits],
          chainId: BASE_SEPOLIA_CHAIN_ID,
        })
        setStepMsg('Menunggu konfirmasi approve di Base Sepolia...')
        const approveReceipt = await publicClient.waitForTransactionReceipt({ hash: approveHash })
        if (approveReceipt.status !== 'success') {
          throw new Error('Transaksi approve gagal (reverted).')
        }
      }

      setStepMsg('Konfirmasi deposit escrow di MetaMask...')
      const depositHash = await writeContractMut.mutateAsync({
        abi: trustBridgeEscrowAbi,
        address: ESCROW_CONTRACT_ADDRESS,
        functionName: 'deposit',
        args: [BigInt(milestoneId), normalizedFreelancer as Address, amountUnits],
        chainId: BASE_SEPOLIA_CHAIN_ID,
      })

      setPendingVerify({ txHash: depositHash, walletAddress: address, action: 'fund' })
      setStepMsg('Menunggu konfirmasi deposit di Base Sepolia...')
      const depositReceipt = await publicClient.waitForTransactionReceipt({ hash: depositHash })
      if (depositReceipt.status !== 'success') {
        setPendingVerify(null)
        throw new Error('Transaksi deposit gagal (reverted).')
      }

      await verifyOnServer(depositHash, address, 'fund')
    } catch (err) {
      setStepMsg('')
      setErrorMsg(formatWeb3Error(err, 'Gagal mendanai milestone on-chain.'))
    } finally {
      setWorking(false)
    }
  }

  async function handleReleaseOnChain() {
    if (!address || !ESCROW_CONTRACT_ADDRESS || !publicClient) return
    setWorking(true)
    setErrorMsg('')
    try {
      setStepMsg('Konfirmasi pelepasan dana (release) di MetaMask...')
      const releaseHash = await writeContractMut.mutateAsync({
        abi: trustBridgeEscrowAbi,
        address: ESCROW_CONTRACT_ADDRESS,
        functionName: 'release',
        args: [BigInt(milestoneId)],
        chainId: BASE_SEPOLIA_CHAIN_ID,
      })

      setPendingVerify({ txHash: releaseHash, walletAddress: address, action: 'release' })
      setStepMsg('Menunggu konfirmasi release di Base Sepolia...')
      const releaseReceipt = await publicClient.waitForTransactionReceipt({ hash: releaseHash })
      if (releaseReceipt.status !== 'success') {
        setPendingVerify(null)
        throw new Error('Transaksi release gagal (reverted).')
      }

      await verifyOnServer(releaseHash, address, 'release')
    } catch (err) {
      setStepMsg('')
      setErrorMsg(formatWeb3Error(err, 'Gagal melepas dana milestone on-chain.'))
    } finally {
      setWorking(false)
    }
  }

  if (milestoneStatus !== 'Menunggu pendanaan' && milestoneStatus !== 'Menunggu tinjauan') {
    return (
      <MilestoneTxBadge
        txHash={existingTxHash}
        chainId={existingChainId}
      />
    )
  }

  const isFundingMode = milestoneStatus === 'Menunggu pendanaan'
  const showReleaseAction =
    milestoneStatus === 'Menunggu tinjauan' && (Boolean(existingTxHash) || alreadyFundedOnChain)

  return (
    <div className="tbw-onchain-box">
      <div className="tbw-onchain-head">
        <strong>
          <ShieldCheck size={14} className="text-[#006b82]" aria-hidden="true" />
          {isFundingMode ? 'Escrow On-Chain (Testnet)' : 'Pelepasan On-Chain (Testnet)'}
        </strong>
        <span className="tbw-chain-pill">Base Sepolia</span>
      </div>

      {!isEscrowConfigured ? (
        <p className="tbw-note">
          Mode crypto belum aktif karena <code>VITE_USDC_CONTRACT_ADDRESS</code> dan{' '}
          <code>VITE_ESCROW_CONTRACT_ADDRESS</code> belum diisi di <code>frontend/.env</code>.
          Gunakan panduan deploy di <code>contracts/README.md</code>, atau tetap pakai tombol simulasi di bawah.
        </p>
      ) : !isConnected ? (
        <>
          <p className="tbw-note">
            {isFundingMode
              ? 'Hubungkan MetaMask untuk menjalankan approve() + deposit() mUSDC testnet.'
              : 'Hubungkan MetaMask untuk memeriksa atau melepas dana escrow on-chain.'}
          </p>
          <button
            type="button"
            className="tbw-action-btn is-primary"
            disabled={connectMut.isPending}
            onClick={() => void handleConnectQuick()}
          >
            <Wallet size={14} aria-hidden="true" />
            {connectMut.isPending ? 'Menghubungkan...' : 'Hubungkan MetaMask'}
          </button>
        </>
      ) : wrongChain ? (
        <button
          type="button"
          className="tbw-action-btn is-primary"
          disabled={switchChainMut.isPending}
          onClick={() => void handleSwitchChain()}
        >
          <RefreshCw size={14} aria-hidden="true" />
          {switchChainMut.isPending ? 'Mengalihkan...' : 'Ganti ke Base Sepolia (84532)'}
        </button>
      ) : isFundingMode ? (
        <>
          <div className="tbw-amount-row">
            <label htmlFor={`usdc-input-${milestoneId}`}>Nominal mUSDC Testnet</label>
            <input
              id={`usdc-input-${milestoneId}`}
              inputMode="decimal"
              value={usdcInput}
              disabled={working}
              onChange={(e) => setUsdcInput(e.target.value)}
              placeholder="Contoh: 10"
            />
            <span className="tbw-note">
              Acuan demo testnet: Rp16.000 = 1 mUSDC (bebas diubah, bukan uang asli).
            </span>
          </div>

          <p className="tbw-note">
            Wallet freelancer:{' '}
            {normalizedFreelancer ? (
              <strong className="tbw-mono">{shortenAddress(normalizedFreelancer)}</strong>
            ) : (
              <strong>Belum dihubungkan freelancer</strong>
            )}
          </p>

          {!normalizedFreelancer && (
            <p role="alert" className="tbw-err">
              Minta freelancer login lalu klik Hubungkan Wallet di halaman /freelancer agar alamat penerima tersimpan.
            </p>
          )}
          {isSameWallet && (
            <p role="alert" className="tbw-err">
              Alamat wallet klien dan freelancer saat ini sama. Ganti ke akun MetaMask berbeda sebelum deposit.
            </p>
          )}
          {alreadyFundedOnChain && escrowRecord && (
            <p role="alert" className="tbw-err">
              ID milestone #{milestoneId} sudah tercatat didanai sebesar{' '}
              <span className="tbw-mono">{formatUsdcUnits(escrowRecord.amount)} mUSDC</span> di kontrak aktif.
            </p>
          )}

          <button
            type="button"
            className="tbw-action-btn is-primary"
            disabled={working || !normalizedFreelancer || isSameWallet || alreadyFundedOnChain}
            onClick={() => void handleFundOnChain()}
          >
            {working ? 'Memproses transaksi...' : 'Danai On-Chain (mUSDC Testnet)'}
          </button>
        </>
      ) : showReleaseAction ? (
        <>
          {escrowRecord && escrowRecord.amount > 0n && (
            <p className="tbw-note">
              Terkunci di escrow:{' '}
              <strong className="tbw-mono">{formatUsdcUnits(escrowRecord.amount)} mUSDC</strong> ke{' '}
              <span className="tbw-mono">{shortenAddress(escrowRecord.freelancer)}</span>
            </p>
          )}
          {escrowRecord && escrowRecord.amount > 0n && !isClientDepositor && (
            <p role="alert" className="tbw-err">
              Hubungkan akun MetaMask penyetor ({shortenAddress(escrowRecord.client)}) untuk melepas dana.
            </p>
          )}
          {escrowRecord?.released ? (
            <p className="tbw-ok">Dana sudah dilepas di kontrak. Klik verifikasi jika status server belum berubah.</p>
          ) : (
            <button
              type="button"
              className="tbw-action-btn is-primary"
              disabled={working || Boolean(escrowRecord && escrowRecord.amount > 0n && !isClientDepositor)}
              onClick={() => void handleReleaseOnChain()}
            >
              {working ? 'Memproses transaksi...' : 'Setujui & Cairkan On-Chain (release)'}
            </button>
          )}
        </>
      ) : (
        <p className="tbw-note">
          Milestone ini didanai dengan simulasi database (bukan kontrak escrow). Gunakan tombol Setujui Hasil di bawah.
        </p>
      )}

      {existingTxHash && (
        <a
          href={txExplorerUrl(existingChainId, existingTxHash)}
          target="_blank"
          rel="noreferrer"
          className="tbw-tx-link tbw-mono"
        >
          Tx tersimpan: {shortenAddress(existingTxHash)}
          <ExternalLink size={12} aria-hidden="true" />
        </a>
      )}

      {stepMsg && <p role="status" className="tbw-ok">{stepMsg}</p>}
      {errorMsg && <p role="alert" className="tbw-err">{errorMsg}</p>}

      {pendingVerify && !working && (
        <button
          type="button"
          className="tbw-action-btn"
          disabled={verifyMut.isPending}
          onClick={() =>
            void verifyOnServer(pendingVerify.txHash, pendingVerify.walletAddress, pendingVerify.action)
          }
        >
          <RefreshCw size={14} aria-hidden="true" />
          {verifyMut.isPending ? 'Memverifikasi...' : 'Verifikasi Ulang ke Server'}
        </button>
      )}
    </div>
  )
}
