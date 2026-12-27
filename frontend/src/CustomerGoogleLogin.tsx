import { useRef, useState } from 'react'
import { GoogleLogin, GoogleOAuthProvider } from '@react-oauth/google'
import { useQuery } from '@tanstack/react-query'

type GoogleConfig = { enabled: false } | { enabled: true; clientId: string; nonce: string }

export default function CustomerGoogleLogin({ busy, onLogin }: { busy: boolean; onLogin: (credential: string) => void }) {
  const container = useRef<HTMLDivElement>(null)
  const [failed, setFailed] = useState(false)
  const { data } = useQuery<GoogleConfig>({
    queryKey: ['google-login'],
    queryFn: async ({ signal }) => {
      const response = await fetch('/api/login/google', { signal })
      if (!response.ok) throw new Error('Login Google belum tersedia.')
      return response.json()
    },
    retry: false,
    gcTime: 0,
    staleTime: Infinity,
  })
  if (!data?.enabled) return null
  if (failed) return <p role="alert">Google tidak dapat dimuat. Muat ulang halaman atau gunakan email dan kata sandi.</p>
  return (
    <div className="mt-5 grid justify-items-center gap-3" ref={container} inert={busy}>
      <div className="flex w-full items-center gap-3 text-sm font-medium text-slate-600">
        <span className="h-px flex-1 bg-slate-200" />
        Khusus pelanggan
        <span className="h-px flex-1 bg-slate-200" />
      </div>
      <GoogleOAuthProvider clientId={data.clientId} locale="id" onScriptLoadError={() => setFailed(true)}>
        <GoogleLogin
          nonce={data.nonce}
          text="continue_with"
          onSuccess={({ credential }) => {
            if (container.current && !busy && credential) onLogin(credential)
          }}
          onError={() => setFailed(true)}
        />
      </GoogleOAuthProvider>
    </div>
  )
}
