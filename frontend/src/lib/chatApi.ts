import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Role } from '../accounts'
import { getSupabaseRealtimeClient, isSupabaseRealtimeConfigured } from './supabaseRealtime'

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

export type ChatTransportMode = 'off' | 'connecting' | 'realtime' | 'polling'

type RealtimeInfoResponse = {
  enabled: boolean
  topic: string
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

function useChatRealtimeChannel(projectId: number | null): ChatTransportMode {
  const client = useQueryClient()
  const [subState, setSubState] = useState<{
    topic: string
    status: 'realtime' | 'polling'
  } | null>(null)

  const infoQuery = useQuery<RealtimeInfoResponse>({
    queryKey: ['api', 'chat-realtime', projectId],
    enabled: projectId !== null && isSupabaseRealtimeConfigured,
    queryFn: async ({ signal }) => {
      const res = await fetch(`/api/projects/${projectId}/chat/realtime`, { signal })
      if (!res.ok) throw new Error('Realtime info unavailable')
      return res.json()
    },
    staleTime: Infinity,
    retry: false,
  })

  const topic =
    isSupabaseRealtimeConfigured && infoQuery.data?.enabled ? infoQuery.data.topic : ''

  useEffect(() => {
    if (!topic || projectId === null) return
    const supabase = getSupabaseRealtimeClient()
    if (!supabase) return

    let active = true
    const channel = supabase
      .channel(topic, { config: { broadcast: { self: false } } })
      .on('broadcast', { event: 'new_message' }, () => {
        void client.invalidateQueries({ queryKey: ['api', 'messages', projectId] })
      })
      .subscribe((status) => {
        if (!active) return
        if (status === 'SUBSCRIBED') {
          setSubState({ topic, status: 'realtime' })
          void client.invalidateQueries({ queryKey: ['api', 'messages', projectId] })
        } else if (
          status === 'CHANNEL_ERROR' ||
          status === 'TIMED_OUT' ||
          status === 'CLOSED'
        ) {
          setSubState({ topic, status: 'polling' })
        }
      })

    return () => {
      active = false
      void supabase.removeChannel(channel)
    }
  }, [client, projectId, topic])

  if (projectId === null) return 'off'
  if (!isSupabaseRealtimeConfigured) return 'polling'
  if (infoQuery.isError) return 'polling'
  if (infoQuery.isSuccess && !infoQuery.data.enabled) return 'polling'
  if (topic && subState?.topic === topic) return subState.status
  return 'connecting'
}

export function useProjectMessages(projectId: number | null) {
  const client = useQueryClient()
  const transportMode = useChatRealtimeChannel(projectId)

  const query = useQuery<ApiChatMessage[]>({
    queryKey: ['api', 'messages', projectId],
    enabled: projectId !== null,
    queryFn: async ({ signal }) => {
      const previous = client.getQueryData<ApiChatMessage[]>(['api', 'messages', projectId]) ?? []
      const messages = [...previous]
      let page: ApiChatMessage[]
      do {
        const after = messages.at(-1)?.id ?? 0
        const res = await fetch(`/api/projects/${projectId}/messages?after=${after}`, { signal })
        if (!res.ok) throw new Error(await parseError(res, 'Gagal memuat pesan.'))
        page = await res.json()
        messages.push(...page)
      } while (page.length === 200)
      return messages
    },
    refetchInterval: transportMode === 'realtime' ? false : 2500,
    retry: false,
  })

  return { ...query, transportMode }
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
      return qc.invalidateQueries({ queryKey: ['api', 'messages', created.project_id] })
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
