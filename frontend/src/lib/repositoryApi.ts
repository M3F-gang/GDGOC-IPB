import { useQuery } from '@tanstack/react-query'

export type RepositoryFileMeta = {
  path: string
  status: string
  size?: number
  binary?: boolean
  truncated?: boolean
}

export type Repository = {
  connected: boolean
  host?: string
  path?: string
  branch?: string
  consent?: boolean
  customer_consent?: boolean
  freelancer_consent?: boolean
  ready?: boolean
  files?: RepositoryFileMeta[]
  file_count?: number
  repository_truncated?: boolean
  checkpoints: { id: number; milestone_id: number | null; commit: string; previous: string; state: string; error: string; created_at: string; changes: { files: { path: string; status: string }[]; truncated: boolean } | null }[]
}

export function useRepository(projectId: number | null) {
  return useQuery({
    queryKey: ['api', 'repository', projectId],
    enabled: projectId !== null,
    queryFn: async ({ signal }) => {
      const response = await fetch(`/api/projects/${projectId}/repository`, { signal })
      if (!response.ok) throw new Error('Repository tidak dapat dimuat.')
      return response.json() as Promise<Repository>
    },
    refetchInterval: 5000,
  })
}
