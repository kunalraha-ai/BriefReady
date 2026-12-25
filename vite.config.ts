import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'BRIEFREADY_API_PORT')
  const port = env.BRIEFREADY_API_PORT || '8000'
  const upstream = { target: 'http://127.0.0.1:' + port }
  const proxy = { '/api/ai': upstream, '/api/github_scan': upstream }
  return {
    plugins: [react()],
    base: './',
    build: { assetsInlineLimit: 0 },
    server: { proxy },
    preview: { proxy },
  }
})
