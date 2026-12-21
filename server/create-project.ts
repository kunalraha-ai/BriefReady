import { extract, type AiConfig } from './intelligence.ts'
import type { NewBrief } from '../src/contracts.ts'
import { padded, type Project } from '../src/model.ts'
import { Problem, validateEmailSize } from '../src/workflow.ts'

export async function fromBrief(input: NewBrief, signal?: AbortSignal, ai?: AiConfig): Promise<Project> {
  const { brief } = input
  const analysis = await extract(brief, signal, ai)
  if (!analysis.requirements.length)
    throw new Problem(422, 'Include a request or deliverable to start the review.')
  if (analysis.requirements.length > 300)
    throw new Problem(422, 'This brief has over 300 items. Split it into smaller projects and try again.')
  const at = Date.now()
  const p: Project = {
    ...input,
    id: crypto.randomUUID(),
    created: at,
    updated: at,
    icon: 0,
    ...analysis,
    scopeVersion: 1,
    history: [{ type: 'brief', title: 'Original brief added', body: brief, at }],
    approvals: [],
  }
  p.requirements.forEach((r, i) => {
    if (
      r.id !== 'REQ-' + padded(i + 1) ||
      (r.evidence && !brief.includes(r.evidence)) ||
      (!r.evidence && r.status !== 'Missing') ||
      (r.status !== 'Confirmed' && !r.question.trim())
    )
      throw new Problem(
        422,
        'Some findings could not be linked to the original brief. Try a more specific request.',
      )
  })
  for (const m of p.materials) m.note = m.note.slice(0, 2000)
  validateEmailSize(p)
  return p
}

