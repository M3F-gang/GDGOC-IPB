import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'

export type Role = 'Admin' | 'Freelancer' | 'Pelanggan biasa'
export const dashboardByRole: Record<Role, string> = {
  Admin: '/admin',
  Freelancer: '/freelancer',
  'Pelanggan biasa': '/pelanggan',
}

export type FreelancerDetails = {
  display_name: string
  skills: string
  rate: number
  description: string
  portfolio_url: string
}
type Profile = { id: number; name: string; email: string; role: Role; freelancer?: FreelancerDetails }

export function accountHome(profile: Profile) {
  return profile.role === 'Freelancer' && !profile.freelancer
    ? '/freelancer/profil'
    : dashboardByRole[profile.role]
}

type Action =
  | { type: 'logout' }
  | { type: 'deleteAccount' }
  | { type: 'login' | 'register'; data: FormData; role: Role | null; remember: boolean }
  | { type: 'login/google'; credential: string; password?: string; remember: boolean; role?: Role }
  | { type: 'freelancer/profile'; data: FreelancerDetails }
const profileKey = ['session', 'profile'] as const

async function fetchProfile(signal?: AbortSignal): Promise<Profile | null> {
  const response = await fetch('/api/me', { signal, cache: 'no-store' })
  if (response.status === 401) return null
  if (!response.ok) throw new Error('Profil belum dapat dimuat.')
  const profile: Profile = await response.json()
  if (!Object.hasOwn(dashboardByRole, profile.role)) throw new Error('Peran akun tidak dikenali.')
  return profile
}

export function useProfile() {
  return useQuery({
    queryKey: profileKey,
    queryFn: ({ signal }) => fetchProfile(signal),
    retry: false,
    staleTime: 30_000,
  })
}

export function useAccountAction() {
  const client = useQueryClient()
  const navigate = useNavigate()
  return useMutation({
    gcTime: 0,
    mutationFn: async (action: Action) => {
      const endpoint = action.type === 'login' && action.role === 'Admin' ? '/api/admin/login' : '/api/' + action.type
      if (action.type === 'deleteAccount') {
        const res = await fetch('/api/me', { method: 'DELETE' })
        if (!res.ok) throw new Error('Gagal menghapus akun.')
        return null
      }
      const body = action.type === 'logout' ? undefined
        : action.type === 'freelancer/profile' ? action.data
        : action.type === 'login/google'
          ? { credential: action.credential, password: action.password, remember: action.remember, role: action.role }
          : { ...Object.fromEntries(action.data), role: action.role, remember: action.remember }
      const response = await fetch(endpoint, {
        method: action.type === 'freelancer/profile' ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }).catch(() => null)
      if (!response) throw new Error('Server belum dapat dihubungi.')
      if (!response.ok) {
        const info = await response.json().catch(() => null)
        throw Object.assign(new Error(info?.error || 'Permintaan gagal. Silakan coba lagi.'), { code: info?.code })
      }
      if (action.type === 'logout') return null
      const profile = await fetchProfile()
      if (!profile) throw new Error('Sesi belum aktif. Silakan masuk kembali.')
      return profile
    },
    onSuccess: async (profile) => {
      await client.cancelQueries({ queryKey: profileKey })
      client.setQueryData(profileKey, profile)
      if (!profile) client.removeQueries({ queryKey: ['api'] })
      navigate(profile ? accountHome(profile) : '/', { replace: true })
    },
  })
}
