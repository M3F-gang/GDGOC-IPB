import { useEffect, useRef, useState } from 'react'
import {
  useConnect,
  useConnection,
  useConnectors,
  useDisconnect,
  usePublicClient,
  useReadContract,
  useSwitchChain,
  useWriteContract, useSignMessage,
} from 'wagmi'
import { Coins, ExternalLink, LogOut, RefreshCw, Unlink, Wallet, X } from 'lucide-react'
import { mockUsdcAbi } from '../../lib/web3Abis'
import {
  addressExplorerUrl,
  BASE_SEPOLIA_CHAIN_ID,
  formatUsdcUnits,
  formatWeb3Error,
  isUsdcConfigured,
  shortenAddress,
  USDC_CONTRACT_ADDRESS,
  USDC_DECIMALS,
} from '../../lib/web3Config'
import { useMyWallet, useSaveWalletAddress } from '../../lib/workspaceApi'
import './web3.css'

type Props = {
  enabled: boolean
  roleHint: 'client' | 'freelancer'
}

export default function WalletConnectControl({ enabled, roleHint }: Props) {
  const [open, setOpen] = useState(false)
  const [statusMsg, setStatusMsg] = useState('')
  const [errorMsg, setErrorMsg] = useState('')
  const [minting, setMinting] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)
  const sign = useSignMessage()

  const connection = useConnection()
  const connectors = useConnectors()
  const connectMut = useConnect()
  const disconnectMut = useDisconnect()
  const switchChainMut = useSwitchChain()
  const writeContractMut = useWriteContract()
  const currentChain = connection.chainId === 80002 ? 80002 : BASE_SEPOLIA_CHAIN_ID
  const publicClient = usePublicClient({ chainId: currentChain })

  const myWalletQuery = useMyWallet(enabled)
  const saveWalletMut = useSaveWalletAddress()

  const address = connection.address
  const isConnected = connection.isConnected && Boolean(address)
  const wrongChain = isConnected && connection.chainId !== currentChain
  const savedWallet = myWalletQuery.data?.wallet_address || ''

  const balanceQuery = useReadContract({
    abi: mockUsdcAbi,
    address: USDC_CONTRACT_ADDRESS ?? undefined,
    functionName: 'balanceOf',
    args: address ? [address] : undefined,
    chainId: BASE_SEPOLIA_CHAIN_ID,
    query: {
      enabled: isConnected && isUsdcConfigured && !wrongChain,
      refetchInterval: 12_000,
    },
  })

  async function verify() {
    if (!address || wrongChain) return
    setErrorMsg('')
    try {
      const response = await fetch('/api/me/wallet/challenge', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({wallet_address:address,chain_id:currentChain}) })
      const challenge = await response.json()
      if (!response.ok) throw new Error(challenge.error)
      const signature = await sign.mutateAsync({message:challenge.message, account:address})
      await saveWalletMut.mutateAsync({wallet_address:address,signature})
      setStatusMsg('Wallet terverifikasi.')
    } catch (err) {setErrorMsg(formatWeb3Error(err,'Verifikasi wallet gagal.'))}
  }

  useEffect(() => {
    if (!open) return
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false)
    }
    function onPointerDown(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('mousedown', onPointerDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('mousedown', onPointerDown)
    }
  }, [open])

  function pickPreferredConnector() {
    const metaMask = connectors.find((c) => c.id.toLowerCase().includes('metamask') || c.name.toLowerCase().includes('metamask'))
    return metaMask ?? connectors[0]
  }

  async function handleConnect(connectorId?: string) {
    setErrorMsg('')
    setStatusMsg('')
    const connector = connectorId
      ? connectors.find((c) => c.id === connectorId)
      : pickPreferredConnector()
    if (!connector) {
      setErrorMsg('Ekstensi MetaMask tidak ditemukan. Pasang MetaMask lalu muat ulang halaman.')
      return
    }
    try {
      await connectMut.mutateAsync({ connector, chainId: BASE_SEPOLIA_CHAIN_ID })
      setStatusMsg('Wallet terhubung.')
    } catch (err) {
      setErrorMsg(formatWeb3Error(err, 'Gagal menghubungkan wallet.'))
    }
  }

  async function handleSwitchChain() {
    setErrorMsg('')
    setStatusMsg('')
    try {
      await switchChainMut.mutateAsync({ chainId: BASE_SEPOLIA_CHAIN_ID })
      setStatusMsg('Jaringan dialihkan ke Base Sepolia.')
    } catch (err) {
      setErrorMsg(formatWeb3Error(err, 'Gagal mengganti jaringan ke Base Sepolia.'))
    }
  }

  async function handleMintTestUsdc() {
    if (!address || !USDC_CONTRACT_ADDRESS || !publicClient) return
    setErrorMsg('')
    setStatusMsg('')
    setMinting(true)
    try {
      const amount = 100n * 10n ** BigInt(USDC_DECIMALS)
      const hash = await writeContractMut.mutateAsync({
        abi: mockUsdcAbi,
        address: USDC_CONTRACT_ADDRESS,
        functionName: 'mint',
        args: [address, amount],
        chainId: BASE_SEPOLIA_CHAIN_ID,
      })
      setStatusMsg('Menunggu konfirmasi pencetakan 100 mUSDC...')
      const receipt = await publicClient.waitForTransactionReceipt({ hash })
      if (receipt.status !== 'success') {
        setErrorMsg('Pencetakan mUSDC gagal di jaringan Base Sepolia.')
      } else {
        setStatusMsg('100 mUSDC testnet berhasil ditambahkan ke wallet Anda.')
        void balanceQuery.refetch()
      }
    } catch (err) {
      setErrorMsg(formatWeb3Error(err, 'Gagal mencetak mUSDC testnet.'))
    } finally {
      setMinting(false)
    }
  }

  async function handleClearSavedWallet() {
    setErrorMsg('')
    setStatusMsg('')
    try {
      await saveWalletMut.mutateAsync('')

      setStatusMsg('Tautan alamat wallet dihapus dari akun Anda.')
    } catch (err) {
      setErrorMsg(formatWeb3Error(err, 'Gagal menghapus tautan alamat wallet.'))
    }
  }

  function handleDisconnect() {
    setErrorMsg('')
    setStatusMsg('')
    disconnectMut.mutate()
  }

  if (!isConnected) {
    return (
      <div className="tbw-wallet-wrap" ref={wrapRef}>
        <button
          type="button"
          className="tbw-wallet-btn is-primary"
          disabled={connectMut.isPending}
          onClick={() => {
            if (connectors.length > 1) {
              setOpen((prev) => !prev)
            } else {
              void handleConnect()
            }
          }}
        >
          <Wallet size={15} strokeWidth={2} aria-hidden="true" />
          {connectMut.isPending ? 'Menghubungkan...' : 'Hubungkan Wallet'}
        </button>

        {open && (
          <div className="tbw-popover" role="dialog" aria-label="Pilih wallet browser">
            <div className="tbw-popover-head">
              <strong>Pilih Wallet Browser</strong>
              <button
                type="button"
                className="tbw-icon-close"
                aria-label="Tutup panel wallet"
                onClick={() => setOpen(false)}
              >
                <X size={15} aria-hidden="true" />
              </button>
            </div>
            <p className="tbw-note">
              Gunakan akun testing di jaringan Base Sepolia (84532). Jangan gunakan wallet berisi dana asli.
            </p>
            <div className="tbw-popover-actions">
              {connectors.map((c) => (
                <button
                  key={c.uid}
                  type="button"
                  className="tbw-action-btn is-primary"
                  disabled={connectMut.isPending}
                  onClick={() => {
                    setOpen(false)
                    void handleConnect(c.id)
                  }}
                >
                  <Wallet size={14} aria-hidden="true" />
                  {c.name}
                </button>
              ))}
            </div>
            {savedWallet && (
              <div className="tbw-kv">
                <span>Tersimpan</span>
                <strong className="tbw-mono">{shortenAddress(savedWallet)}</strong>
              </div>
            )}
            {errorMsg && <p role="alert" className="tbw-err">{errorMsg}</p>}
          </div>
        )}

        {!open && errorMsg && (
          <div className="tbw-popover" role="alert">
            <p className="tbw-err">{errorMsg}</p>
            <button type="button" className="tbw-action-btn" onClick={() => setErrorMsg('')}>
              Tutup
            </button>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="tbw-wallet-wrap" ref={wrapRef}>
      {wrongChain ? (
        <button
          type="button"
          className="tbw-wallet-btn is-warn"
          disabled={switchChainMut.isPending}
          onClick={() => void handleSwitchChain()}
        >
          <span className="tbw-dot is-warn" aria-hidden="true" />
          {switchChainMut.isPending ? 'Mengalihkan...' : 'Ganti ke Base Sepolia'}
        </button>
      ) : (
        <button
          type="button"
          className="tbw-wallet-btn"
          aria-expanded={open}
          onClick={() => setOpen((prev) => !prev)}
        >
          <span className="tbw-dot" aria-hidden="true" />
          <span className="tbw-mono">{shortenAddress(address)}</span>
        </button>
      )}

      {!open && errorMsg && (
        <div className="tbw-popover" role="alert">
          <p className="tbw-err">{errorMsg}</p>
          <button type="button" className="tbw-action-btn" onClick={() => setErrorMsg('')}>
            Tutup
          </button>
        </div>
      )}

      {open && (
        <div className="tbw-popover" role="dialog" aria-label="Detail wallet Web3">
          <div className="tbw-popover-head">
            <strong>Wallet Testnet ({currentChain === 80002 ? 'Polygon Amoy' : 'Base Sepolia'})</strong>
            <button
              type="button"
              className="tbw-icon-close"
              aria-label="Tutup panel wallet"
              onClick={() => setOpen(false)}
            >
              <X size={15} aria-hidden="true" />
            </button>
          </div>

          <div className="tbw-kv">
            <span>Alamat aktif</span>
            <a
              href={addressExplorerUrl(currentChain, address || '')}
              target="_blank"
              rel="noreferrer"
              className="tbw-tx-link tbw-mono"
            >
              {shortenAddress(address)}
              <ExternalLink size={12} aria-hidden="true" />
            </a>
          </div>

          <div className="tbw-kv">
            <span>Tersimpan di akun</span>
            <strong className="tbw-mono">
              {saveWalletMut.isPending
                ? 'Menyimpan...'
                : savedWallet
                  ? shortenAddress(savedWallet)
                  : 'Belum tersimpan'}
            </strong>
          </div>

          {myWalletQuery.data?.verified && savedWallet.toLowerCase()===address?.toLowerCase() ? <p>Wallet terverifikasi</p> : <button type="button" className="tbw-action-btn" disabled={wrongChain || sign.isPending || saveWalletMut.isPending} onClick={verify}>Verifikasi wallet dengan tanda tangan</button>}
          {isUsdcConfigured && !wrongChain && currentChain===84532 ? (
            <div className="tbw-kv">
              <span>Saldo mUSDC (uji)</span>
              <strong className="tbw-mono">
                {balanceQuery.isPending
                  ? 'Memuat...'
                  : `${formatUsdcUnits(balanceQuery.data)} mUSDC`}
              </strong>
            </div>
          ) : (
            <p className="tbw-note">
              Periksa token testnet di panel milestone.
            </p>
          )}

          <p className="tbw-note">
            {roleHint === 'freelancer'
              ? 'Alamat ini disimpan sebagai tujuan pencairan dana saat klien memanggil release().'
              : 'Alamat ini dipakai untuk mendanai dan melepas dana escrow testnet milestone.'}
          </p>

          {statusMsg && <p role="status" className="tbw-ok">{statusMsg}</p>}
          {errorMsg && <p role="alert" className="tbw-err">{errorMsg}</p>}

          <div className="tbw-popover-actions">
            {wrongChain && (
              <button
                type="button"
                className="tbw-action-btn is-primary"
                disabled={switchChainMut.isPending}
                onClick={() => void handleSwitchChain()}
              >
                <RefreshCw size={14} aria-hidden="true" />
                Ganti ke Base Sepolia (84532)
              </button>
            )}

            {isUsdcConfigured && !wrongChain && currentChain===84532 && (
              <button
                type="button"
                className="tbw-action-btn is-primary"
                disabled={minting}
                onClick={() => void handleMintTestUsdc()}
              >
                <Coins size={14} aria-hidden="true" />
                {minting ? 'Mencetak mUSDC...' : 'Cetak 100 mUSDC (Testnet)'}
              </button>
            )}

            {savedWallet && (
              <button
                type="button"
                className="tbw-action-btn"
                disabled={saveWalletMut.isPending}
                onClick={() => void handleClearSavedWallet()}
              >
                <Unlink size={14} aria-hidden="true" />
                Hapus Tautan dari Akun
              </button>
            )}

            <button type="button" className="tbw-action-btn is-danger" onClick={handleDisconnect}>
              <LogOut size={14} aria-hidden="true" />
              Putuskan Wallet
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
