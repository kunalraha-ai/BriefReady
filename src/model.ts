import type { Command } from './contracts'
export type { Command }
export type Requirement = {
  id: string
  title: string
  status: 'Confirmed' | 'Unclear' | 'Missing'
  evidence: string
  question: string
  answer?: string
}
export type Material = {
  id: string
  name: string
  status: 'Promised' | 'Received' | 'Reviewed' | 'Missing'
  note: string
}
export type Entry = {
  reply?: Pick<Extract<Command, { type: 'reply' }>, 'text' | 'matches'>
  title: string
  body: string
  at: number
  type: 'brief' | 'edit' | 'reply' | 'material' | 'email' | 'download' | 'approval'
}
export type Approval = {
  markdown?: string
  version: number
  at: number
  requirements: Requirement[]
  materials: Material[]
  note: string
}
export type Project = {
  id: string
  name: string
  client: string
  brief: string
  created: number
  updated: number
  requirements: Requirement[]
  materials: Material[]
  history: Entry[]
  approvals: Approval[]
  revision?: number
  scopeVersion?: number
  engine?: string
  generated?: { subject: string; body: string; source: string }
  icon: number
  draft?: { subject: string; body: string; source: string }
  nextReq?: number
  nextMat?: number
}
export type Section = 'requirements' | 'email' | 'replies' | 'materials' | 'scope' | 'history' | 'checklist' | 'verification'
export type ProjectProps = {
  p: Project
  commit: (command: Command, toast?: string) => Promise<boolean>
  busy: boolean
  failure?: string
  matchReply: (
    reply: string,
    signal?: AbortSignal,
  ) => Promise<{ answers: Record<string, string>; engine: string }>
  notify: (s: string) => void
  download: (snapshot?: Approval) => void
}

export const currentApproval = (p: Project) => {
  const last = p.approvals[0]
  if (p.scopeVersion !== undefined) return last?.version === p.scopeVersion ? last : undefined
  return last &&
    JSON.stringify([last.requirements, last.materials]) === JSON.stringify([p.requirements, p.materials])
    ? last
    : undefined
}
export const versionOf = (p: Project) => currentApproval(p)?.version ?? (p.approvals[0]?.version ?? 0) + 1
export const questions = (p: Project) => p.requirements.filter((r) => r.status !== 'Confirmed')
export const progress = (p: Project) => p.requirements.length - questions(p).length
export const pathFor = (p: Pick<Project, 'id'>, section: Section = 'requirements') =>
  '#/project/' + p.id + '/' + section
export const dateLabel = (ms: number) =>
  new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(ms)
export function distance(ms: number) {
  const min = Math.max(0, Math.floor((Date.now() - ms) / 60000))
  if (min < 1) return 'Just now'
  if (min < 60) return min + 'm ago'
  if (min < 1440) return Math.floor(min / 60) + 'h ago'
  if (min < 1440 * 7) return Math.floor(min / 1440) + 'd ago'
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(ms)
}
export const padded = (n: number) => String(n).padStart(3, '0')

export type ProjectSummary = Pick<Project, 'id' | 'name' | 'client' | 'icon' | 'updated' | 'revision'> & {
  history: Pick<Entry, 'at' | 'title' | 'type'>[]
  status: 'Approved' | 'In review' | 'Ready for approval'
  total: number
  open: number
  version: number
}

export function engineLabel(engine: string) {
  return /^(?:gnani-)?evon(?:-v?3[.]5)?$/i.test(engine) ? 'Gnani Evon v3.5' : engine
}
