// This is a local evidence index, not a test runner. Do not evaluate source or persist snippets.
import type { Approval, Project, Requirement } from './model'

export interface CodeEvidence { path: string; line: number; text: string }
export interface ScanSummary {
  source: 'zip' | 'github'
  label: string
  filesScanned: number
  filesSkipped: number
  truncated: boolean
  limitations: string[]
}
export type FindingStatus = 'found' | 'review' | 'not-located' | 'not-scanned'
export type Reference = CodeEvidence & { kind: 'source' | 'test' | 'reference'; matched: string[] }
export interface VerificationFinding {
  id: string
  title: string
  status: FindingStatus
  reason: string
  references: Reference[]
}
export const LIMITS = { lines: 8_000, lineChars: 480, requirements: 250, terms: 24, references: 3 } as const

export function selectScope(project: Pick<Project, 'requirements' | 'approvals'>, selection = 'latest') {
  const approvals = [...project.approvals].sort((a, b) => b.version - a.version)
  const approval: Approval | undefined = selection === 'working' ? undefined
    : (selection === 'latest' ? approvals[0] : approvals.find(a => String(a.version) === selection) ?? approvals[0])
  return { requirements: approval?.requirements ?? project.requirements,
    label: approval ? 'Approved v' + approval.version : 'Current working scope', approvals }
}

const ignored = new Set(('a an the and or of to from with using in into on by for as at it its is are must should can ' +
  'be able need needs needed has have has will we i they who each that this these their our your us user users ' +
  'allow allows support supports show display include feature implement should system project application app ' +
  'please use provide want would add work website page pages screen').split(/\s+/))
const neutral = new Set('get set list view create update delete remove new default data type return string export import api test main home'.split(' '))
const alphabet = /[\p{L}\p{N}]+/gu
function termsOf(raw: string, limit: number): Set<string> {
  const words = raw.normalize('NFKC')
    .replace(/(\p{Lu}+)(\p{Lu}\p{Ll})/gu, '$1 $2')
    .replace(/(\p{Ll}|\d)(\p{Lu})/gu, '$1 $2').toLowerCase()
    .replace(/\blog[ -]?in\b|\bsign[ -]?in\b/g, 'signin')
    .replace(/\be[ -]mail\b/g, 'email')
    .match(alphabet) ?? []
  const result = new Set<string>()
  for (let word of words) {
    if (word.length < 2 || word.length > 60 || ignored.has(word) || /^\d+$/.test(word)) continue
    if (/[^aeiou]ies$/.test(word) && word.length > 5) word = word.slice(0, -3) + 'y'
    else if (word.length > 3 && /s$/.test(word) && !/(ss|us|is)$/.test(word)) word = word.slice(0, -1)
    result.add(word)
    if (result.size >= limit) break
  }
  return result
}

const testPath = /(^|\/)(__tests__|tests?|fixtures?|mocks?|examples?|demos?)(\/|$)|[._-](test|spec|fixture|mock)\.|(^|\/)(test_|conftest\.)/i
const documentation = /(^|\/)(docs?|readme|changelog)(\/|[.]|$)|\.(?:mdx?|txt|rst|json|ya?ml|toml|lock|svg|csv|xml)$/i
const sourcePath = /\.(?:[cm]?[jt]sx?|py|rs|go|rb|java|kt|swift|cs|php|c|cpp|h|hpp|vue|svelte|css|scss|html?|sql|dart)$/i
const commentOrStub = /^(?:\/\/|\/\*|\*|#|<!--|"""|''')|\b(?:TODO|FIXME|NotImplemented(?:Error)?|placeholder|not implemented)\b/i
const negative = /\b(?:no|not|never|without|exclude[ds]?|excluding|forbid(?:den)?|prohibit(?:ed)?|out of scope|mustn['’]t|don't|cannot)\b/i
const externalDecision = /\b(?:budget|deadline|go[- ]live date|launch date|approval owner|sign[- ]off owner|client supplies|client will (?:provide|send))\b/i
function kindOf(path: string, text: string): Reference['kind'] {
  if (testPath.test(path)) return 'test'
  if (documentation.test(path) || !sourcePath.test(path) || commentOrStub.test(text)) return 'reference'
  return 'source'
}

function indexEvidence(evidence: readonly CodeEvidence[]) {
  const byTerm = new Map<string, number[]>()
  const seen = new Set<string>()
  const lines: (CodeEvidence & {kind: Reference['kind']})[] = []
  let clipped = evidence.length > LIMITS.lines
  // Limit before tokenization; never trust the external import size.
  for (let i = 0; i < Math.min(LIMITS.lines, evidence.length); i++) {
    const e = evidence[i]
    if (!e || typeof e.path !== 'string' || !e.path || e.path.length > 512 ||
       /[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(e.path) || !Number.isSafeInteger(e.line) || e.line < 1 ||
       typeof e.text !== 'string') continue
    const location = e.path + '\0' + e.line
    if (seen.has(location)) continue
    const text = e.text.slice(0, LIMITS.lineChars).split(/[\r\n]/, 1)[0].trim()
    if (!text) continue
    seen.add(location)
    if (e.text.length > LIMITS.lineChars || /[\r\n]/.test(e.text)) clipped = true
    const id = lines.length
    lines.push({path:e.path, line:e.line, text, kind:kindOf(e.path, text)})
    for (const term of termsOf(text, 96)) {
      const existing = byTerm.get(term)
      if (existing) existing.push(id)
      else byTerm.set(term, [id])
    }
  }
  return { byTerm, lines, clipped }
}

type IndexedEvidence = ReturnType<typeof indexEvidence>
function assess(r: Requirement, index: IndexedEvidence, scanned: boolean): VerificationFinding {
  const result = (status: FindingStatus, reason: string, references: Reference[] = []): VerificationFinding =>
    ({id:r.id, title:r.title, status, reason, references})
  if (!scanned) return result('not-scanned', 'No readable source lines have been inspected for this scope.')
  const title = r.title.slice(0, 1000), answer = r.answer?.slice(0, 1000) ?? ''
  const anchors = termsOf(title, LIMITS.terms)
  const answerAnchors = termsOf(answer, 8)
  const query = new Set([...anchors, ...answerAnchors])
  const titleSignal = [...anchors].filter(term => !neutral.has(term))
  const scores = new Map<number, string[]>()
  for (const term of query) {
    for (const id of index.byTerm.get(term) ?? []) {
      const hits = scores.get(id)
      if (hits) hits.push(term)
      else scores.set(id, [term])
    }
  }
  const ranked = [...scores].map(([id, matched]) => {
    const row = index.lines[id]
    const anchorHits = matched.filter(term => anchors.has(term))
    const distinctive = anchorHits.some(term => !neutral.has(term))
    const ratio = anchorHits.length / Math.max(1, anchors.size)
    const single = anchors.size === 1 && titleSignal.length === 1 && titleSignal[0].length >= 5
    const strength = distinctive && (single || (anchorHits.length >= 2 && ratio >= 0.6))
    // One generic overlap ("get", "list", etc.) is never a candidate.
    const candidate = distinctive || (matched.length >= 2 && matched.some(term => !neutral.has(term)))
    const answerTerms = [...answerAnchors].filter(term => !anchors.has(term) && !neutral.has(term))
    const answerSupported = answerTerms.length === 0 || answerTerms.every(term => matched.includes(term))
    const strong = strength && answerSupported && row.kind === 'source'
    const weight = Number(strong) * 100 + anchorHits.length * 6 + matched.length + (row.kind === 'source' ? 2 : 0)
    return {row, matched, candidate, strong, weight}
  }).filter(row => row.candidate).sort((a, b) =>
    b.weight - a.weight || (a.row.path < b.row.path ? -1 : a.row.path > b.row.path ? 1 : a.row.line - b.row.line))
  const refs: Reference[] = ranked.slice(0, LIMITS.references).map(c => ({...c.row, matched:c.matched}))
  if (r.status !== 'Confirmed') return result('review', 'The scope still marks this requirement as '+r.status.toLowerCase()+'. Clarify it before assessing implementation.', refs)
  if (negative.test(title+' '+answer+' '+(r.evidence ?? '').slice(0,1000))) return result('review', 'A negative constraint needs human review. Matching or missing words cannot prove absence.', refs)
  if (externalDecision.test(title)) return result('review', 'This looks like a delivery or client decision, not something source alone can establish.', refs)
  if (!query.size || !titleSignal.length) return result('review', 'The requirement is too broad for a meaningful code comparison.', refs)
  if (!refs.length) return result('not-located', 'No matching terms were located in the scanned excerpts. This does not mean the feature is missing.')
  if (ranked[0].strong) return result('found', 'Matching requirement terms appear in a source line. Inspect the reference and test the behavior.', refs)
  if (refs.every(ref => ref.kind !== 'source')) return result('review', 'Matches appear only in tests, documentation, configuration, comments or placeholders.', refs)
  return result('review', 'Some terms match, but the source references are not specific enough for a stronger finding.', refs)
}

/** Pure local scan; callers retain ownership of all inputs. No external services. */
export function verifyRequirements(requirements: readonly Requirement[], evidence: readonly CodeEvidence[], summary: ScanSummary | null) {
  const index = indexEvidence(summary ? evidence : [])
  const scanned = Boolean(summary && summary.filesScanned > 0 && index.lines.length > 0)
  return {
    findings: requirements.slice(0, LIMITS.requirements).map(r => assess(r, index, scanned)),
    indexedLines: index.lines.length,
    clipped: index.clipped,
    omittedRequirements: Math.max(0, requirements.length - LIMITS.requirements),
  }
}
