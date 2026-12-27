import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'

export type Role = 'Admin' | 'Freelancer' | 'Pelanggan biasa'
type Profile = { id: number; name: string; email: string; role: Role }
type Action =
  | { type: 'logout' }
  | { type: 'login' | 'register'; data: FormData; role: Role | null; destination?: string }
  | { type: 'login/google'; credential: string; password?: string }
const profileKey = ['session', 'profile'] as const

export function useProfile() {
  return useQuery<Profile | null>({
    queryKey: profileKey,
    queryFn: async ({ signal }) => {
      const response = await fetch('/api/me', { signal })
      if (response.status === 401) return null
      if (!response.ok) throw new Error('Profil belum dapat dimuat.')
      return response.json()
    },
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
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: action.type === 'logout' ? undefined
          : action.type === 'login/google' ? JSON.stringify({ credential: action.credential, password: action.password })
          : JSON.stringify({ ...Object.fromEntries(action.data), role: action.role }),
      }).catch(() => null)
      if (!response) throw new Error('Server belum dapat dihubungi.')
      if (!response.ok) {
        const info = await response.json().catch(() => null)
        throw Object.assign(new Error(info?.error || 'Permintaan gagal. Silakan coba lagi.'), { code: info?.code })
      }
    },
    onSuccess: async (_, action) => {
      await client.cancelQueries({ queryKey: profileKey })
      if (action.type === 'logout') client.setQueryData(profileKey, null)
      else await client.invalidateQueries({ queryKey: profileKey })
      navigate(action.type === 'logout' ? '/' : action.type === 'login/google' ? '/pelanggan' : action.destination || '/', { replace: true })
    },
  })
}
