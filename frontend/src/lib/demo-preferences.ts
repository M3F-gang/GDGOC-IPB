export type DemoRole = 'freelancer' | 'klien'
export type DemoGoal = 'samudra' | 'brief' | 'tarif' | 'pengamat' | 'kandidat'
export type ConsentKey = 'pantau' | 'samar' | 'simulasi'

export interface DemoRates {
  dasborAdmin: number
  pembayaranOnline: number
}

export interface DemoPreferences {
  role: DemoRole | null
  goal: DemoGoal | null
  consent: Record<ConsentKey, boolean>
  rates: DemoRates
  completedAt: string | null
}

export const DEMO_PREFERENCES_KEY = 'trustbridge.demo-preferences.v1'

export const DEFAULT_RATES: DemoRates = {
  dasborAdmin: 500_000,
  pembayaranOnline: 750_000,
}

export function isDemoRole(value: unknown): value is DemoRole {
  return value === 'freelancer' || value === 'klien'
}

export function isDemoGoal(value: unknown): value is DemoGoal {
  return (
    value === 'samudra' ||
    value === 'brief' ||
    value === 'tarif' ||
    value === 'pengamat' ||
    value === 'kandidat'
  )
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function toRate(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : fallback
}

export function readDemoPreferences(): DemoPreferences | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(DEMO_PREFERENCES_KEY)
    if (!raw) return null
    const data: unknown = JSON.parse(raw)
    if (!isRecord(data)) return null
    const consent = isRecord(data.consent) ? data.consent : {}
    const rates = isRecord(data.rates) ? data.rates : {}
    return {
      role: isDemoRole(data.role) ? data.role : null,
      goal: isDemoGoal(data.goal) ? data.goal : null,
      consent: {
        pantau: consent.pantau === true,
        samar: consent.samar === true,
        simulasi: consent.simulasi === true,
      },
      rates: {
        dasborAdmin: toRate(rates.dasborAdmin, DEFAULT_RATES.dasborAdmin),
        pembayaranOnline: toRate(rates.pembayaranOnline, DEFAULT_RATES.pembayaranOnline),
      },
      completedAt: typeof data.completedAt === 'string' ? data.completedAt : null,
    }
  } catch {
    return null
  }
}

export function saveDemoPreferences(preferences: DemoPreferences): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(DEMO_PREFERENCES_KEY, JSON.stringify(preferences))
  } catch {
    // Penyimpanan penuh atau diblokir: demo tetap berjalan tanpa preferensi tersimpan.
  }
}

export function clearDemoPreferences(): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.removeItem(DEMO_PREFERENCES_KEY)
  } catch {
    // Diabaikan.
  }
}
