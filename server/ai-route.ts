import { z } from 'zod'
import { createInput, requirement } from '../src/contracts.ts'
import { Problem } from '../src/workflow.ts'
import { fromBrief } from './create-project.ts'
import { match } from './intelligence.ts'
import { gnaniConfig, type GnaniEnv } from './gnani.ts'

const input = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('create'), brief: createInput }),
  z.strictObject({
    action: z.literal('match'),
    text: z.string().trim().min(1).max(16000),
    questions: z.array(requirement).max(300),
  }),
])
const json = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } })

export async function handleAi(req: Request, env: GnaniEnv) {
  try {
    if (req.method !== 'POST') return json({ error: 'Use POST.' }, 405)
    if (req.headers.get('sec-fetch-site') === 'cross-site' ||
      (req.headers.get('origin') && req.headers.get('origin') !== new URL(req.url).origin))
      return json({ error: 'Open BriefReady directly.' }, 403)
    if (!req.headers.get('content-type')?.toLowerCase().startsWith('application/json'))
      return json({ error: 'Use a JSON request body.' }, 415)
    const bytes = await req.arrayBuffer()
    if (bytes.byteLength > 1024 * 1024) return json({ error: 'The request is too large.' }, 413)
    const data = input.parse(JSON.parse(new TextDecoder().decode(bytes)))
    const ai = { gnani: gnaniConfig(env) }
    if (data.action === 'create') {
      return json({ project: await fromBrief(data.brief, req.signal, ai) }, 201)
    }
    return json(await match(data.text, data.questions, req.signal, ai))
  } catch (error) {
    if (error instanceof Problem) return json({ error: error.message }, error.status)
    if (error instanceof z.ZodError || error instanceof SyntaxError)
      return json({ error: 'Check the required fields and their values.' }, 422)
    return json({ error: 'Could not complete analysis. Try again.' }, 500)
  }
}
