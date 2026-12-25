// Standalone UI test. Only controlled fixture data is used; no remote source or model is contacted.
import assert from 'node:assert/strict'
import { mkdtemp, writeFile, rm } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { chromium } from 'playwright'
import { createServer } from 'vite'
const folder=await mkdtemp(join(process.cwd(),'tests','verification-fixture-'))
let server, browser
try {
  await writeFile(join(folder,'index.html'),'<!doctype html><html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1"><div id="root"></div><script type="module" src="./exercise.jsx"></script></html>')
  await writeFile(join(folder,'exercise.jsx'),`
    import React, { useState } from 'react'
    import { createRoot } from 'react-dom/client'
    import { RequirementVerification } from '../../src/RequirementVerification'
    import '../../src/base.css'
    const r=(id,title)=>({id,title,status:'Confirmed',question:'',evidence:''})
    const project={id:'fixture',requirements:[r('REQ-012','Track deliveries')],approvals:[{version:1,requirements:[r('REQ-001','Export invoices to CSV')]}]}
    const evidence=[{path:'src/invoice.ts',line:41,text:'exportInvoiceCsv("<b>example</b>")'}]
    const summary={source:'zip',label:'example.zip',filesScanned:1,filesSkipped:1,truncated:true,limitations:['One file was outside the supported sizes.']}
    const snapshot=JSON.stringify(project)
    function Fixture(){const [scan,setScan]=useState(false); return <><button onClick={()=>setScan(!scan)}>Toggle sample scan</button>
      <RequirementVerification project={project} evidence={scan ? evidence : []} summary={scan ? summary : null}/><output>{JSON.stringify(project)===snapshot?'Scope unchanged':'Scope mutated'}</output></>}
    createRoot(document.getElementById('root')).render(<Fixture/>)
  `)
  server=await createServer({server:{host:'127.0.0.1',port:0}, logLevel:'error'}); await server.listen()
  const url='http://127.0.0.1:'+server.httpServer.address().port+'/tests/'+basename(folder)+'/index.html'
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined})
  for(const width of [1280,375]) {
    const p=await browser.newPage({viewport:{width,height:900}})
    const errors=[]; p.on('pageerror',err=>errors.push(err.message)); p.setDefaultTimeout(30000)
    await p.goto(url,{waitUntil:'domcontentloaded',timeout:60000})
    await p.getByText('No source scanned yet.',{exact:true}).waitFor()
    await p.getByText('Not scanned',{exact:true}).waitFor()
    assert.equal(await p.getByLabel('Scope to compare').inputValue(),'latest')
    await p.getByRole('button',{name:'Toggle sample scan'}).click()
    await p.getByText('Evidence found',{exact:true}).waitFor(); await p.locator('.rv-findings summary').click()
    await p.getByText('src/invoice.ts:41',{exact:true}).waitFor()
    assert.equal(await p.locator('.rv-details pre').innerText(),'exportInvoiceCsv("<b>example</b>")')
    assert.equal(await p.locator('.rv-details pre b').count(),0)
    await p.getByLabel('Scope to compare').selectOption('working'); await p.getByText('Not located',{exact:true}).waitFor()
    await p.getByLabel('Filter evidence findings').selectOption('found'); await p.getByText('No findings match this filter.').waitFor()
    await p.getByText('Scope unchanged',{exact:true}).waitFor()
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Unexpected horizontal overflow')
    assert.deepEqual(errors,[]); await p.close(); console.log('Report checks passed at '+width+'px.')
  }
} finally { await browser?.close(); await server?.close(); await rm(folder,{recursive:true,force:true}) }
