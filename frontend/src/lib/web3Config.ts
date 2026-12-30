import { createConfig, http } from 'wagmi'
import { baseSepolia, polygonAmoy } from 'wagmi/chains'
import { injected } from 'wagmi/connectors'
import { formatUnits, isAddress, parseUnits, type Address } from 'viem'

export const BASE_SEPOLIA_CHAIN_ID = baseSepolia.id
export const BASE_SEPOLIA_RPC_URL =
  import.meta.env.VITE_BASE_SEPOLIA_RPC_URL?.trim() || 'https://sepolia.base.org'

const rawUsdcAddress = import.meta.env.VITE_USDC_CONTRACT_ADDRESS?.trim() || ''
const rawEscrowAddress = import.meta.env.VITE_ESCROW_CONTRACT_ADDRESS?.trim() || ''

export const USDC_CONTRACT_ADDRESS: Address | null = isAddress(rawUsdcAddress)
  ? rawUsdcAddress
  : null

export const ESCROW_CONTRACT_ADDRESS: Address | null = isAddress(rawEscrowAddress)
  ? rawEscrowAddress
  : null

export const isUsdcConfigured = USDC_CONTRACT_ADDRESS !== null
export const isEscrowConfigured =
  USDC_CONTRACT_ADDRESS !== null && ESCROW_CONTRACT_ADDRESS !== null

export const USDC_DECIMALS = 6
export const DEMO_IDR_PER_USDC = 16_000

export const wagmiConfig = createConfig({
  chains: [baseSepolia, polygonAmoy],
  connectors: [injected()],
  transports: {
    [baseSepolia.id]: http(BASE_SEPOLIA_RPC_URL),
    [polygonAmoy.id]: http(import.meta.env.VITE_POLYGON_AMOY_RPC_URL || 'https://rpc-amoy.polygon.technology'),
  },
})

export function shortenAddress(address?: string | null): string {
  if (!address) return ''
  if (address.length <= 12) return address
  return `${address.slice(0, 6)}...${address.slice(-4)}`
}

export function chainLabel(chainId?: number): string {
  if (chainId === 84532) return 'Base Sepolia'
  if (chainId === 80002) return 'Polygon Amoy'
  return chainId ? `Chain ${chainId}` : 'Testnet'
}

export function txExplorerUrl(chainId: number | undefined, txHash: string): string {
  if (chainId === 80002) return `https://amoy.polygonscan.com/tx/${txHash}`
  return `https://sepolia.basescan.org/tx/${txHash}`
}

export function addressExplorerUrl(chainId: number | undefined, address: string): string {
  if (chainId === 80002) return `https://amoy.polygonscan.com/address/${address}`
  return `https://sepolia.basescan.org/address/${address}`
}

export function parseUsdcUnits(raw: string): bigint | null {
  const normalized = raw.trim().replace(',', '.')
  if (!/^\d+(\.\d{1,6})?$/.test(normalized)) return null
  try {
    const units = parseUnits(normalized, USDC_DECIMALS)
    return units > 0n ? units : null
  } catch {
    return null
  }
}

export function formatUsdcUnits(units: bigint | undefined): string {
  if (units === undefined) return '0'
  const raw = formatUnits(units, USDC_DECIMALS)
  const [whole, frac = ''] = raw.split('.')
  const trimmedFrac = frac.slice(0, 2).replace(/0+$/, '')
  return trimmedFrac ? `${whole}.${trimmedFrac}` : whole
}

export function suggestedUsdcFromIdr(idrAmount: number): string {
  if (!Number.isFinite(idrAmount) || idrAmount <= 0) return '1'
  const value = Math.max(1, Math.round((idrAmount / DEMO_IDR_PER_USDC) * 100) / 100)
  return Number.isInteger(value) ? String(value) : value.toFixed(2).replace(/0+$/, '')
}

export function formatWeb3Error(error: unknown, fallback: string): string {
  if (!(error instanceof Error)) return fallback
  const msg = error.message || ''
  const lower = msg.toLowerCase()
  if (lower.includes('user rejected') || lower.includes('user denied') || lower.includes('4001')) {
    return 'Transaksi dibatalkan dari MetaMask.'
  }
  if (lower.includes('insufficient funds')) {
    return 'Saldo ETH Base Sepolia tidak cukup untuk biaya gas transaksi.'
  }
  if (lower.includes('insufficient balance')) {
    return 'Saldo mUSDC testnet tidak cukup. Cetak mUSDC dulu dari tombol Wallet.'
  }
  if (lower.includes('client and freelancer must differ')) {
    return 'Alamat wallet klien dan freelancer tidak boleh sama.'
  }
  if (lower.includes('milestone already funded')) {
    return 'ID milestone ini sudah pernah didanai pada kontrak escrow aktif.'
  }
  if (lower.includes('only client can release')) {
    return 'Hanya wallet klien penyetor yang dapat melepas dana milestone ini.'
  }
  if (lower.includes('already released')) {
    return 'Dana milestone ini sudah pernah dilepas on-chain.'
  }
  if (lower.includes('provider not found') || lower.includes('no ethereum')) {
    return 'Ekstensi MetaMask tidak terdeteksi di browser ini.'
  }
  const shortMatch = msg.match(/Details:\s*([^\n]+)/i)
  if (shortMatch?.[1]) return shortMatch[1].trim()
  return msg.length > 180 ? `${msg.slice(0, 180)}...` : msg || fallback
}
