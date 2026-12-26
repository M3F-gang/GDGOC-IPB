import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const proxy = { '/api': 'http://127.0.0.1:8080', '/openapi.yaml': 'http://127.0.0.1:8080' }
export default defineConfig({
  devtools: false,
  server: { proxy, watch: { ignored: ['**/.local/**'] }, fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.local/**'] } },
  preview: { proxy },
  plugins: [react()],
})

