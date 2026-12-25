// Run with Node 24+: node --test tests/codebase-scan.test.mjs
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {scanCodeZip, scanLimits} from '../src/codebaseScan.ts'
import {zipFixture} from './source-zip-fixture.mjs'
const buffer = bytes => Uint8Array.from(bytes).buffer
const scan = (items, label='project.zip') => scanCodeZip(buffer(zipFixture(items)),label)
test('stored and deflated entries retain path and one-based line numbers, including CRLF and blank lines',async()=>{
  const {evidence,summary}=await scan([{path:'root/',type:4},{path:'root/app.TS',text:'\nexport const demo = 3;\r\n\r\nconsole.log(demo)',method:0},{path:'root/π.py',text:'print(123)'}])
  assert.deepEqual(evidence,[{path:'root/app.TS',line:2,text:'export const demo = 3;'},{path:'root/app.TS',line:4,text:'console.log(demo)'},{path:'root/π.py',line:1,text:'print(123)'}])
  assert.equal(summary.filesScanned,2); assert.equal(summary.filesSkipped,0);assert.equal(summary.truncated,false)
})
test('filters hidden, generated, vendor, sensitive, non-text, non-UTF8 and symlink entries', async()=>{
  const excluded=['.env','repo/.git/config.py','repo/vendor/v.js','repo/build/a.js','repo/keyring/secret.py','repo/app.min.js','repo/data.zip']
  const {evidence,summary}=await scan([...excluded.map(path=>({path,text:'do not use'})),{path:'repo/link.js',type:10,text:'src.ts'},{path:'repo/binary.js',text:Buffer.from([65,0])},{path:'repo/latin1.py',text:Buffer.from([255])},{path:'repo/deploy.ts',text:'const API_KEY = "fixture-test-value"'},{path:'repo/settings.ts',text:'const example = "mysql://demo:sandbox@localhost/example"'},{path:'repo/ok.py',text:'print(4)'}])
  assert.deepEqual(evidence,[{path:'repo/ok.py',line:1,text:'print(4)'}]); assert.equal(summary.filesSkipped,12)
})
test('archive with no reviewable lines reports no evidence',async()=>{
  const {evidence,summary}=await scan([{path:'img.jpg',text:'abc'},{path:'empty.js'}])
  assert.equal(evidence.length,0); assert.equal(summary.filesSkipped,1);assert.equal(summary.filesScanned,1)
})
test('never evaluates source',async()=>{
  delete globalThis.__zipFixtureExecuted
  const text='globalThis.__zipFixtureExecuted = true'
  const {evidence}=await scan([{path:'run.js',text}])
  assert.equal(evidence[0].text,text);assert.equal(globalThis.__zipFixtureExecuted,undefined)
})
test('unsafe and ambiguous names rejected',async()=>{
 for (const path of ['../abc.js','/abc.js','root/../abc.js','root/./abc.js','root//abc.js','root\\abc.js','C:/abc.js','root/\u202eabc.js']) {
    await assert.rejects(scan([{path}]),/unsafe or ambiguous/)
 }
 await assert.rejects(scan([{path:'x.ts'},{path:'X.TS'}]),/duplicate/)
 await assert.rejects(scan([{path:Buffer.from([255])}]),/UTF-8/)
})
test('rejects malformed, encrypted, unexpected compression sizes and integrity errors',async()=>{
  for (const raw of [Buffer.alloc(0),Buffer.from('not zip'),zipFixture([{path:'x.ts'}]).subarray(0,37)]) await assert.rejects(scanCodeZip(buffer(raw),'bad.zip'))
  await assert.rejects(scan([{path:'my.ts',text:'literal',flags:1}]),/damaged/)
  for (const method of [0,8]) {
    await assert.rejects(scan([{path:'my.ts',text:'short sample',method,expanded:2}]),/damaged/)
    await assert.rejects(scan([{path:'my.ts',text:'short sample',method,checksum:0}]),/damaged/)
  }
})
test('supports data-descriptor flag and catches inconsistencies in non-descriptor headers',async()=>{
  assert.equal((await scan([{path:'x.js',text:'const x=1',flags:8}])).evidence.length,1)
  const bytes=zipFixture([{path:'a.js',text:'abc'}]);bytes.writeUInt32LE(99,22)
  await assert.rejects(scanCodeZip(buffer(bytes),'bad.zip'),/damaged/)
})
test('enforces bounds on archive and directory size',async()=>{
  await assert.rejects(scanCodeZip(new ArrayBuffer(scanLimits.archiveBytes+1),'big.zip'),/12 MiB/)
  const b=zipFixture([]);b.writeUInt16LE(scanLimits.directoryEntries+1,8);b.writeUInt16LE(scanLimits.directoryEntries+1,10)
  await assert.rejects(scanCodeZip(buffer(b),'many.zip'),/3,000 entries/)
})
test('skips oversized files and explains clipped snippets/file lines',async()=>{
 const {evidence,summary}=await scan([{path:'big.js',text:'x'.repeat(scanLimits.fileBytes+1)},{path:'long.js',text:('x'.repeat(scanLimits.snippetLength+1)+'\n').repeat(scanLimits.linesPerFile+1)}],'/tmp/demo.zip')
 assert.equal(evidence.length,scanLimits.linesPerFile);assert.ok(evidence.every(e=>e.text.length===scanLimits.snippetLength));assert.equal(summary.truncated,true)
 assert.equal(summary.label,'demo.zip');assert.equal(summary.filesSkipped,1);assert.match(summary.limitations.join(' '),/shortened/)
})
test('bounds cumulative evidence and reports skipped unsupported compression',async()=>{
 const items=Array.from({length:20},(_,i)=>({path:'src/source'+i+'.ts',text:('line\n').repeat(160)}))
 items.unshift({path:'slow.ts',text:'sample',method:12})
 const {evidence,summary}=await scan(items);assert.equal(evidence.length,scanLimits.entries);assert.ok(summary.truncated);assert.match(summary.limitations.join(' '),/compression/)
})
