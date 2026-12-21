import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { handleAi } from './server/ai-route'
import type { GnaniEnv } from './server/gnani'
import type { IncomingMessage, ServerResponse } from 'node:http'

function localAi(env: GnaniEnv): Plugin {
  async function middleware(req: IncomingMessage, res: ServerResponse, next: () => void) {
    if (req.url?.split('?')[0] !== '/api/ai') return next()
    const controller = new AbortController()
    res.once('close', () => {
      if (!res.writableEnded) controller.abort()
    })
    try {
      const chunks: Buffer[] = []
      let count = 0
      for await (const chunk of req) {
        const buffer = Buffer.from(chunk)
        count += buffer.length
        if (count > 1024 * 1024) {
          res.writeHead(413, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ error: 'The request is too large.' }))
          return
        }
        chunks.push(buffer)
      }
      const headers = new Headers()
      for (const [key, value] of Object.entries(req.headers)) {
        if (value) headers.set(key, Array.isArray(value) ? value.join(', ') : value)
      }
      const request = new Request('http://' + req.headers.host + req.url, {
        method: req.method,
        headers,
        body: req.method === 'POST' ? new Uint8Array(Buffer.concat(chunks)) : undefined,
        signal: controller.signal,
      })
      const response = await handleAi(request, env)
      res.writeHead(response.status, Object.fromEntries(response.headers.entries()))
      res.end(Buffer.from(await response.arrayBuffer()))
    } catch {
      if (!res.destroyed) {
        res.writeHead(500, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ error: 'Could not complete analysis. Try again.' }))
      }
    }
  }
  return {
    name: 'briefready-local-ai',
    configureServer(server) { server.middlewares.use(middleware) },
    configurePreviewServer(server) { server.middlewares.use(middleware) },
  }
}

export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), ['GNANI_', 'BRIEFREADY_']), ...process.env }
  return {
    plugins: [react(), localAi(env)],
    base: './',
    build: { assetsInlineLimit: 0 },
  }
})
