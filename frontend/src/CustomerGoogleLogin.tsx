import { useLayoutEffect, useRef, useState } from 'react'
import { GoogleLogin, GoogleOAuthProvider } from '@react-oauth/google'
import { useQuery } from '@tanstack/react-query'

type GoogleConfig = { enabled: false } | { enabled: true; clientId: string; nonce: string }

export default function CustomerGoogleLogin({ busy, onLogin }: { busy: boolean; onLogin: (credential: string) => void }) {
  const container = useRef<HTMLDivElement>(null)
  const [failed, setFailed] = useState(false)
  const [width, setWidth] = useState(0)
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
  useLayoutEffect(() => {
    if (!container.current) return
    const observer = new ResizeObserver(([entry]) => {
      setWidth(Math.min(400, Math.floor(entry.contentRect.width)))
    })
    observer.observe(container.current)
    return () => observer.disconnect()
  }, [data?.enabled, failed])
  if (!data?.enabled) return null
  if (failed) return <p role="alert">Google tidak dapat dimuat. Muat ulang halaman atau gunakan email dan kata sandi.</p>
  return (
    <div className="entry-google" ref={container} inert={busy} aria-label="Google khusus pelanggan" role="group">
      <GoogleOAuthProvider clientId={data.clientId} locale="id" onScriptLoadError={() => setFailed(true)}>
        {width > 0 && <GoogleLogin
          width={width}
          size="large"
          logo_alignment="center"
          nonce={data.nonce}
          text="continue_with"
          onSuccess={({ credential }) => {
            if (container.current && !busy && credential) onLogin(credential)
          }}
          onError={() => setFailed(true)}
        />}
      </GoogleOAuthProvider>
    </div>
  )
}
