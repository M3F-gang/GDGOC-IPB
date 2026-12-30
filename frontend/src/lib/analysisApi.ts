import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Agreement, Analysis } from '../types/analysis'

async function request<T>(url: string, options: RequestInit): Promise<T> {
  const response = await fetch(url, options)
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    throw new Error(body?.error ?? 'Tidak dapat menghubungi layanan analisis.')
  }
  return response.status === 204 ? undefined as T : response.json()
}

export const jobsKey = (id: number | null) => ['api', 'analyses', id] as const

export function useAnalyses(projectId: number | null) {
  const client = useQueryClient()
  const base = `/api/projects/${projectId}`
  const options = { enabled: projectId !== null, retry: false, refetchInterval: 2500 }
  const agreement = useQuery({
    ...options,
    queryKey: ['api', 'agreement', projectId],
    queryFn: ({ signal }) => request<Agreement>(base + '/agreements/active', { signal }),
  })
  const [choice, choose] = useState(0)
  const targets = agreement.data?.targets ?? []
  const target = targets.find(t => t.id === choice) ?? (targets.length === 1 ? targets[0] : undefined)
  const jobs = useQuery({
    ...options,
    queryKey: jobsKey(projectId),
    queryFn: ({ signal }) => request<Analysis[]>(base + '/analyses', { signal }),
  })
  const consent = useMutation({
    mutationKey: ['consent', projectId],
    mutationFn: (accepted: boolean) => request<void>(base + '/ai-consent', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ accepted, version: agreement.data?.version }),
    }),
    onSuccess: () => client.invalidateQueries({ queryKey: ['api', 'agreement', projectId] }),
  })
  const start = useMutation({
    mutationKey: ['analyse', projectId],
    mutationFn: (message_id: number) => request<{ id: number }>(base + '/analyses', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message_id, milestone_id: target?.id }),
    }),
    onSuccess: async ({ id }, message_id) => {
      const queryKey = jobsKey(projectId)
      if (!projectId) return
      await client.cancelQueries({ queryKey })
      client.setQueryData<Analysis[]>(queryKey, (old = []) => [
        { id, message_id, progress: 0, state: 'queued' },
        ...old.filter(j => j.message_id !== message_id),
      ])
    },
  })
  const byMessage = new Map(jobs.data?.filter(job => !target || !job.freelancer_id || job.freelancer_id === target.freelancer_id).map(job => [job.message_id, job]))
  return { choose, target, targets, projectId, agreement, jobs, consent, start, byMessage }
}

export type ProjectAnalysis = ReturnType<typeof useAnalyses>
