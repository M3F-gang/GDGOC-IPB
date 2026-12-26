import { useEffect, useState } from 'react'

export type Role = 'Freelancer' | 'Pelanggan biasa'
type Profile = { id: number; name: string; email: string; role: Role }

export function useProfile() {
  const [profile, setProfile] = useState<Profile | null>(null)
  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/me', { signal: controller.signal })
      .then(response => response.ok ? response.json() : null)
      .then(data => { if (!controller.signal.aborted) setProfile(data) })
      .catch(() => { /* The landing page remains accessible offline. */ })
    return () => controller.abort()
  }, [])
  return profile
}

export async function logout() {
  const response = await fetch('/api/logout', { method: 'POST' }).catch(() => null)
  if (response?.ok) location.replace('/')
  else window.alert('Gagal keluar. Coba lagi.')
}

export async function authenticate(data: FormData, role: Role | null) {
  const response = await fetch(role ? '/api/register' : '/api/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...Object.fromEntries(data), role }),
  })
  if (!response.ok) return (await response.json()).error || 'Permintaan gagal.'
  location.replace('/')
}
