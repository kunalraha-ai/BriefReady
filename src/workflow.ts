import { draftEmail } from './analysis.ts'
import { checklist } from './checklist.ts'
import { currentApproval, padded, questions, versionOf } from './model.ts'
import type { Approval, Command, Entry, Material, Project, Requirement } from './model.ts'

export class Problem extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}
export const conflict = () =>
  new Problem(
    409,
    'This project has changed in another tab. Reload to review the latest version before saving.',
  )

function emailContent(p: Project) {
  const approved = currentApproval(p)
  const open = questions(p)
  const subject =
    (approved ? 'Approved scope for ' : open.length ? 'Questions about ' : 'Scope confirmation for ') + p.name
  const greeting = p.client ? 'Hi ' + p.client + ',' : 'Hi there,'
  const body = approved
    ? `${greeting}\n\nWe’ve recorded approval of scope v${approved.version} for ${p.name}. Thank you for confirming the details.`
    : !p.requirements.length
      ? `${greeting}\n\nCould you share the requirements for ${p.name}?\n\nThank you!`
      : draftEmail(p.name, p.client, p.requirements)
  return { subject, body, open }
}

export async function generateEmail(p: Project) {
  const { subject, body, open } = emailContent(p)
  const bytes = new TextEncoder().encode(JSON.stringify([subject, body, open]))
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
  const source = Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('')
  return { subject, body, source }
}

function isDeepStrictEqual(a: Requirement | Material, b: Requirement | Material) {
  return JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort())
}

export function validateEmailSize(p: Project) {
  if (emailContent(p).body.length > 60000)
    throw new Problem(422, 'Shorten the open questions so they fit in a single clarification email.')
}

function details(item: Requirement | Material) {
  return 'name' in item
    ? [item.id, item.name, item.status, item.note].filter(Boolean).join('\n')
    : [
        item.id,
        item.title,
        item.status,
        item.evidence && 'From the brief\n' + item.evidence,
        item.question,
        item.answer,
      ]
        .filter(Boolean)
        .join('\n')
}
function changes(before: Requirement | Material | undefined, after: Requirement | Material) {
  return (before ? 'Previously\n' + details(before) + '\n\nNow\n' : '') + details(after)
}

type Outcome = { entry?: Entry; approved?: Approval; markdown?: string }

// Apply one validated action inside a write transaction. Only this function can
// advance the active scope version. Email and history activity leave it intact.
export function apply(p: Project, command: Command): Outcome {
  const at = Date.now()
  const entry = (type: Entry['type'], title: string, body: string): Entry => ({ type, title, body, at })
  const prior = currentApproval(p)
  function revise(event: Entry) {
    if (prior) p.scopeVersion = prior.version + 1
    validateEmailSize(p)
    return { entry: event }
  }
  switch (command.type) {
    case 'saveRequirement': {
      const r = command.item
      const index = p.requirements.findIndex((row) => row.id === r.id)
      const old = p.requirements[index]
      const next = p.nextReq ?? p.requirements.length + 1
      if (!old && r.id !== 'REQ-' + padded(next)) throw conflict()
      if (old ? old.evidence !== r.evidence : r.evidence && !p.brief.includes(r.evidence))
        throw new Problem(422, 'Source evidence must match the original brief and cannot be rewritten.')
      if (r.status !== 'Confirmed' && !r.question)
        throw new Problem(422, 'Enter a question for each open issue.')
      if (!r.answer) delete r.answer
      if (old) {
        if (isDeepStrictEqual(old, r)) return {}
        p.requirements[index] = r
      } else {
        p.requirements.push(r)
        p.nextReq = next + 1
      }
      return revise(entry('edit', r.id + (old ? ' updated' : ' added'), changes(old, r)))
    }
    case 'removeRequirement': {
      const i = p.requirements.findIndex((row) => row.id === command.id)
      if (i < 0) throw conflict()
      p.nextReq ??= p.requirements.length + 1
      const [old] = p.requirements.splice(i, 1)
      return revise(entry('edit', old.id + ' removed', details(old)))
    }
    case 'saveMaterial': {
      const m = command.item
      const i = p.materials.findIndex((row) => row.id === m.id)
      const old = p.materials[i]
      if (old) {
        if (isDeepStrictEqual(m, old)) return {}
        p.materials[i] = m
      } else {
        const next = p.nextMat ?? p.materials.length + 1
        if (m.id !== 'MAT-' + padded(next)) throw conflict()
        p.materials.push(m)
        p.nextMat = next + 1
      }
      return revise(entry('material', m.name + ' · ' + m.status, changes(old, m)))
    }
    case 'removeMaterial': {
      const i = p.materials.findIndex((row) => row.id === command.id)
      if (i < 0) throw conflict()
      p.nextMat ??= p.materials.length + 1
      const [old] = p.materials.splice(i, 1)
      return revise(entry('material', old.name + ' removed', details(old)))
    }
    case 'draft':
    case 'archiveEmail': {
      const { subject, body, source } = command
      if (source !== p.generated?.source && source !== p.draft?.source) throw conflict()
      p.draft = { subject, body, source }
      if (command.type === 'draft') return {}
      if (!subject.trim() || !body.trim()) throw new Problem(422, 'Enter an email subject and message.')
      return { entry: entry('email', 'Clarification email saved', 'Subject: ' + subject + '\n\n' + body) }
    }
    case 'regenerate': {
      const previous = p.draft
      delete p.draft
      if (!previous || (!previous.body.trim() && !previous.subject.trim())) return {}
      return {
        entry: entry(
          'email',
          'Previous email draft',
          'Subject: ' + previous.subject + '\n\n' + previous.body,
        ),
      }
    }
    case 'reply': {
      const open = new Map(questions(p).map((r) => [r.id, r]))
      let confirmed = 0
      const decisions: string[] = []
      for (const [id, match] of Object.entries(command.matches)) {
        if (!match.text) continue
        const r = open.get(id)
        if (!r) throw new Problem(422, 'An answer can only be applied to an open question.')
        if (!match.keepOpen) confirmed++
        r.status = match.keepOpen ? 'Unclear' : 'Confirmed'
        r.answer = match.text
        decisions.push(id + ' · ' + r.status + ' · ' + r.title + '\n' + r.question + '\n' + r.answer)
      }
      const title = confirmed
        ? confirmed + (confirmed === 1 ? ' requirement confirmed' : ' requirements confirmed')
        : 'Client reply saved'
      const body =
        command.text + (decisions.length ? '\n\nReviewed answers\n\n' + decisions.join('\n\n') : '')
      const event = entry('reply', title, body)
      event.reply = { text: command.text, matches: command.matches }
      return decisions.length ? revise(event) : { entry: event }
    }
    case 'approve': {
      if (prior || command.version !== versionOf(p))
        throw new Problem(409, 'Review the current draft before approving this version.')
      if (!p.requirements.length || questions(p).length)
        throw new Problem(422, 'Confirm all requirements before scope approval.')
      const approved: Approval = {
        at,
        version: command.version,
        note: command.note,
        requirements: p.requirements,
        materials: p.materials,
      }
      return {
        approved,
        entry: entry('approval', 'Scope v' + approved.version + ' approved', checklist(p, approved)),
      }
    }
    case 'download': {
      const snapshot = selectVersion(p, command.version)
      const markdown = checklist(p, snapshot)
      return {
        markdown,
        entry: entry('download', 'Checklist downloaded · v' + (snapshot?.version ?? versionOf(p)), markdown),
      }
    }
  }
}

export function selectVersion(p: Project, version?: number) {
  if (version === undefined) return currentApproval(p)
  const approved = p.approvals.find((a) => a.version === version)
  if (!approved) throw new Problem(404, 'This approved version could not be found.')
  return approved
}
