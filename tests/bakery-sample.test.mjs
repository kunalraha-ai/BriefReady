import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { scanCodeZip } from '../src/codebaseScan.ts'
import { verifyRequirements } from '../src/requirementMatcher.ts'

const archive = new URL('../src/assets/bakery-sample.zip', import.meta.url)
const folder = new URL('../examples/bakery/', import.meta.url)
const requirement = (id, title, fields = {}) => ({ id, title, status: 'Confirmed', evidence: '', question: '', ...fields })
async function scanSample() {
  const bytes = await readFile(archive)
  return scanCodeZip(Uint8Array.from(bytes).buffer, 'bakery-sample.zip')
}

test('the bundled archive contains readable storefront source with accurate, one-based line references', async () => {
  const relativePaths = ['index.html', 'src/bakery.css', 'src/catalog.js']
  const originals = new Map(await Promise.all(relativePaths.map(async path =>
    [`daybreak-bakery/${path}`, (await readFile(new URL(path, folder), 'utf8')).split(/\r?\n/)])))
  const { evidence, summary } = await scanSample()
  assert.equal(summary.filesScanned, 3)
  assert.equal(summary.filesSkipped, 0)
  assert.equal(summary.truncated, false)
  assert.deepEqual([...new Set(evidence.map(x => x.path))].sort(), [...originals.keys()].sort())
  for (const { path, line, text } of evidence) assert.equal(text.trim(), originals.get(path)[line - 1].trim())
})

test('one real scan yields different findings for confirmed features and unresolved scope', async () => {
  const { evidence, summary } = await scanSample()
  const requirements = [
    requirement('CAT', 'Product catalog'),
    requirement('CONTACT', 'Contact form'),
    requirement('PAY', 'Online payments', { answer: 'Yes, online payments via Stripe are required.' }),
    requirement('OPEN', 'Online payments', { status: 'Missing', question: 'Does checkout need to be included?' }),
  ]
  const { findings } = verifyRequirements(requirements, evidence, summary)
  assert.deepEqual(findings.map(f => f.status), ['found', 'not-located', 'not-located', 'review'])
  assert.ok(findings[0].references.some(ref => ref.path === 'daybreak-bakery/index.html' && ref.text.includes('product catalog')))
  assert.ok(findings.slice(1).every(f => f.references.length === 0))
})
