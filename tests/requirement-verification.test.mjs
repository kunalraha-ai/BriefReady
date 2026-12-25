import test from 'node:test'
import assert from 'node:assert/strict'
import { verifyRequirements, selectScope, LIMITS } from '../src/requirementMatcher.ts'
const r = (title, more={}) => ({id:'REQ-001',title,status:'Confirmed',evidence:'',question:'',...more})
const row = (text, path='src/invoice.ts', line=7) => ({path,line,text})
const src = {source:'zip',label:'snapshot.zip',filesScanned:1,filesSkipped:0,truncated:false,limitations:[]}
const assess = (requirements, evidence, summary=src) => verifyRequirements(requirements, evidence, summary)
const first = (req, evidence, summary=src) => assess([req],evidence,summary).findings[0]

test('a specific camelCase implementation receives bounded 1-based references', () => {
  const f = first(r('Export invoices to CSV'), [row('return exportInvoiceCsv(rows);')])
  assert.equal(f.status,'found'); assert.equal(f.references[0].path,'src/invoice.ts')
  assert.equal(f.references[0].line,7); assert.match(f.reason,/test the behavior/)
})
test('snake_case identifiers match and source ranks ahead of docs and tests', () => {
  const refs = ['src/invoices.py','README.md','tests/test_summary.py','src/demo.test.js','fixtures/data.ts']
  const f = first(r('Invoice export'),refs.map(path=>row('invoice_export(data)',path)))
  assert.equal(f.status,'found'); assert.equal(f.references[0].kind,'source')
  assert.equal(f.references.length,LIMITS.references)
})
test('only tests, docs, config, comments, and placeholders cannot prove feature existence', () => {
  for (const e of [row('invoice_export()','tests/test_billing.py'),row('invoice_export()','docs/example.md'),row('invoice_export','billing.yaml'),row('// invoice export'),row('throw new Error("TODO: invoice export")')]) {
    const f=first(r('Invoice export'),[e]); assert.equal(f.status,'review'); assert.ok(f.references[0].kind !== 'source')
  }
})
test('partial matches, unresolved questions and non-code delivery promises require review', () => {
  const cases=[[r('Invoice reminders with tax calculation'),row('renderInvoice()')],
    [r('Invoice export',{status:'Missing'}),row('exportInvoice()')], [r('Budget'),row('budget = data.budget')],
    [r('View data'),row('view.data = data')]]
  for (const [req,e] of cases) assert.equal(first(req,[e]).status,'review')
})
test('does not mistake absence or a negated/evidence-only constraint for compliance', () => {
  const item=row('allowCardPayments()')
  for(const req of [r('No card payments'),r('Never allow card payments'),r('Card payments',{evidence:'No transfers; do not allow card payments.'})]) {
    assert.equal(first(req,[item]).status,'review')
  }
})
test('implementation references must also account for a clarified answer', () => {
  const req = r('Invoice export',{answer:'CSV'})
  assert.equal(first(req,[row('exportInvoicePdf()')]).status,'review')
  assert.equal(first(req,[row('exportInvoiceCsv()')]).status,'found')
})
test('a negative result only means not located in scanned excerpts', () => {
  const f = first(r('Calendar reminders'), [row('nextInvoice()')])
  assert.equal(f.status,'not-located'); assert.match(f.reason,/does not mean the feature is missing/)
})
test('no scan, invalid references, and zero readable lines are not negative findings', () => {
  const req = r('Invoice export')
  for(const [items,summary] of [[[row('exportInvoice()')],null],[[],src],[[row('exportInvoice()')],{...src,filesScanned:0}],
    [[row('exportInvoice()','src/task.ts',0),row('','src/file.ts'),row('exportInvoice()','bad\npath.ts')],src]]) {
    assert.equal(first(req,items,summary).status,'not-scanned')
  }
})
test('deduplicates locations, trims snippets and enforces aggregate caps', () => {
  const items=[row('   '),row('invoiceExport()'+' '.repeat(500)),row('invoiceExport()')]
  const a=assess(Array.from({length:LIMITS.requirements+1},(_,i)=>r('Invoice export',{id:String(i)})),items)
  assert.equal(a.indexedLines,1); assert.equal(a.clipped,true); assert.equal(a.omittedRequirements,1)
  assert.ok(a.findings[0].references[0].text.length<=LIMITS.lineChars)
  assert.equal(assess([],Array(LIMITS.lines+1).fill(row('invoiceExport()'))).clipped,true)
})
test('deterministic tie breaks and exact original one-based line references', () => {
  const items=[row('exportInvoice()', 'src/z.js',4),row('exportInvoice()','src/a.js',12),row('exportInvoice()','src/a.js',5)]
  const paths=first(r('Invoice export'),items).references.map(x=>x.path+':'+x.line)
  assert.deepEqual(paths,['src/a.js:5','src/a.js:12','src/z.js:4'])
})
test('approved snapshot is the default, draft and previous versions are explicit, and inputs do not change', () => {
  const reqs=[r('Current draft')], approvals=[{version:1,requirements:[r('Old')]},{version:2,requirements:[r('Latest')]}]
  const p={requirements:reqs,approvals}; const before=JSON.stringify(p)
  assert.equal(selectScope(p).requirements[0].title,'Latest'); assert.equal(selectScope(p,'1').requirements[0].title,'Old')
  assert.equal(selectScope(p,'working').requirements,reqs); assert.equal(selectScope(p,'unknown').requirements[0].title,'Latest')
  assert.equal(selectScope({requirements:reqs,approvals:[]}).requirements,reqs); assert.equal(JSON.stringify(p),before)
})
