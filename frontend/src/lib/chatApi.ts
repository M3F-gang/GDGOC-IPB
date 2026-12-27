import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Role } from '../accounts'

export type ApiProject = {
  id: number
  name: string
}

export type ApiChatMessage = {
  id: number
  project_id: number
  sender_id: number
  sender_name: string
  sender_role: Role
  body: string
  created_at: string
}

async function parseError(response: Response, fallback: string): Promise<string> {
  const info = await response.json().catch(() => null)
  return info?.error || fallback
}

export function useMyProjects(enabled: boolean) {
  return useQuery<ApiProject[]>({
    queryKey: ['api', 'projects'],
    enabled,
    queryFn: async ({ signal }) => {
      const res = await fetch('/api/projects', { signal })
      if (!res.ok) throw new Error(await parseError(res, 'Gagal memuat proyek.'))
      return res.json()
    },
    retry: false,
    staleTime: 10_000,
  })
}

export function useCreateProject() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (name: string) => {
      const res = await fetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name }),
      })
      if (!res.ok) throw new Error(await parseError(res, 'Gagal membuat proyek.'))
      return (await res.json()) as { id: number }
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['api', 'projects'] })
    },
  })
}

export function useInviteFreelancer() {
  return useMutation({
    mutationFn: async ({ projectId, email }: { projectId: number; email: string }) => {
      const res = await fetch(`/api/projects/${projectId}/members`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      })
      if (!res.ok) throw new Error(await parseError(res, 'Gagal mengundang freelancer.'))
      return (await res.json()) as { id: number }
    },
  })
}

export function useProjectMessages(projectId: number | null) {
  return useQuery<ApiChatMessage[]>({
    queryKey: ['api', 'messages', projectId],
    enabled: projectId !== null,
    queryFn: async ({ signal }) => {
      const res = await fetch(`/api/projects/${projectId}/messages`, { signal })
      if (!res.ok) throw new Error(await parseError(res, 'Gagal memuat pesan.'))
      return res.json()
    },
    refetchInterval: 2500,
    retry: false,
  })
}

export function useSendProjectMessage() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ projectId, body }: { projectId: number; body: string }) => {
      const res = await fetch(`/api/projects/${projectId}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body }),
      })
      if (!res.ok) throw new Error(await parseError(res, 'Gagal mengirim pesan.'))
      return (await res.json()) as ApiChatMessage
    },
    onSuccess: (created) => {
      qc.setQueryData<ApiChatMessage[]>(
        ['api', 'messages', created.project_id],
        (prev) => {
          const merged = prev ? [...prev.filter((m) => m.id !== created.id), created] : [created]
          return merged.sort((a, b) => a.id - b.id)
        },
      )
    },
  })
}

export function formatChatTime(iso: string): string {
  const match = iso.match(/T(\d{2}:\d{2})/)
  if (match) return match[1]
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}
