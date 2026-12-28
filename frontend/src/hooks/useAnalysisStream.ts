import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { Analysis } from '../types/analysis'
import { jobsKey } from '../lib/analysisApi'

export function useAnalysisStream(projectId: number | null, job?: Analysis) {
  const client = useQueryClient()
  const active = job?.state === 'running' || job?.state === 'queued' ? job.id : null
  useEffect(() => {
    if (!active || !projectId) return
    const stream = new EventSource(`/api/projects/${projectId}/analyses/${active}/events`)
    const update = (event: MessageEvent<string>) => {
      const next: Analysis = JSON.parse(event.data)
      if (next.id !== active) return
      client.setQueryData<Analysis[]>(jobsKey(projectId), old =>
        old?.map(entry => entry.id === active && entry.progress <= next.progress ? next : entry),
      )
      if (next.state === 'completed' || next.state === 'failed') stream.close()
    }
    for (const name of ['progress', 'completed', 'failed']) stream.addEventListener(name, update)
    stream.onerror = () => {
      void client.invalidateQueries({ queryKey: jobsKey(projectId) })
    }
    return () => stream.close()
  }, [active, client, projectId])
}
