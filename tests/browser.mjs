// Run with npm run test:browser after installing Chromium for Playwright.
// Every browser context gets its own IndexedDB workspace.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createInterface } from 'node:readline'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { sampleBrief } from './fixtures.ts'
import { exerciseCodeReview } from './browser-code-review.mjs'
import { exerciseBakeryDemo } from './bakery-demo-browser.mjs'

async function withServer(run) {
  const api = spawn(process.env.PYTHON || 'python3', ['-m', 'tests.serve_test_api'], {
    stdio: ['ignore', 'pipe', 'inherit'],
  })
  const lines = createInterface({ input: api.stdout })
  const exited = once(api, 'exit')
  let vite
  try {
    const [port] = await Promise.race([
      once(lines, 'line', { signal: AbortSignal.timeout(8000) }),
      exited.then(([code]) => {
        throw new Error('FastAPI test server exited with code ' + code)
      }),
    ])
    vite = await preview({
      preview: {
        host: '127.0.0.1',
        port: 0,
        proxy: { '/api/ai': { target: 'http://127.0.0.1:' + port }, '/api/github_scan': { target: 'http://127.0.0.1:' + port } },
      },
      logLevel: 'error',
    })
    await run('http://127.0.0.1:' + vite.httpServer.address().port)
  } finally {
    try {
      if (vite) await new Promise(resolve => vite.httpServer.close(resolve))
    } finally {
      lines.close()
      api.kill()
      await exited
    }
  }
}

async function exercise(page, url, width) {
  const errors = []
  page.setDefaultTimeout(15000)
  page.setDefaultNavigationTimeout(30000)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
  })

  const button = (name) => page.getByRole('button', { name, exact: true })
  const textbox = (name) => page.getByRole('textbox', { name, exact: true })
  const link = (name) => page.getByRole('link', { name, exact: true }).first()
  const tab = (name) => page.locator('.project-tabs').getByRole('link', { name, exact: true }).click()
  const dialog = page.getByRole('dialog')
  const submit = async (name) => {
    await dialog.getByRole('button', { name, exact: true }).click()
    await dialog.waitFor({ state: 'hidden' })
  }
  const fit = async () =>
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width)
  const project = async () => {
    const id = new URL(page.url()).hash.split('/')[2]
    assert.ok(id, 'Expected a project URL')
    return page.evaluate(
      (projectId) =>
        new Promise((resolve, reject) => {
          const open = indexedDB.open('briefready-workspace', 1)
          open.onerror = () => reject(open.error)
          open.onsuccess = () => {
            const db = open.result
            const request = db.transaction('projects').objectStore('projects').get(projectId)
            request.onsuccess = () => {
              db.close()
              resolve(request.result)
            }
            request.onerror = () => {
              db.close()
              reject(request.error)
            }
          }
        }),
      id,
    )
  }
  const download = async (name) => {
    const [file] = await Promise.all([page.waitForEvent('download'), button(name).click()])
    assert.equal(file.suggestedFilename(), 'checklist.md')
    return readFile(await file.path(), 'utf8')
  }
  const savedReply = () => page.getByRole('heading', { name: 'Reply saved' }).waitFor()
  const answerFields = page.locator('.cor-match textarea')

  // Chromium contexts may grant clipboard access inconsistently. Exercise the fallback explicitly.
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }))
  await page.goto(url)
  await page.getByRole('heading', { name: /From client brief\s+to clear scope\./, level: 1 }).waitFor()
  assert.equal(await page.getByText('AI-powered project scoping', { exact: true }).count(), 0)
  await button('Enable background motion').waitFor()
  await page.evaluate(() => document.fonts.ready)
  await fit()
  await button('Watch demo').click()
  await button('Next step').click()
  await dialog.getByRole('heading', { name: /Review the requirements/ }).waitFor()
  await page.keyboard.press('Escape')
  await link('Open dashboard').click()
  await button('New project').waitFor()
  assert.equal(await dialog.count(), 0)
  assert.equal(await page.locator('.page-guide').count(), 0)
  await fit()
  await page.getByRole('heading', { name: 'No projects yet' }).waitFor()
  assert.equal(await page.locator('.project-card').count(), 0)

  // Check the link from a finding to its source, then compare preview and server download.
  await button('New project').click()
  await dialog.getByRole('heading', { name: 'Start with a client request' }).waitFor()
  await dialog.getByRole('button', { name: 'View example' }).click()
  assert.match(await dialog.getByLabel('Demo client email').inputValue(), /bakery/)
  await dialog.getByRole('button', { name: 'Copy text', exact: true }).click()
  await dialog.getByText('Text selected.', { exact: false }).waitFor()
  await dialog.getByRole('button', { name: 'Use demo email' }).click()
  assert.match(await dialog.locator('#brief').inputValue(), /bakery/)
  await dialog.locator('[name=project]').fill(sampleBrief.name)
  await dialog.locator('[name=client]').fill(sampleBrief.client)
  await dialog.locator('#brief').fill(sampleBrief.brief)
  await submit('Analyze brief')
  await page.getByRole('heading', { name: 'Kiln Workshop Bookings', level: 1 }).waitFor()
  await page.getByRole('heading', { name: 'Review the requirements', exact: true }).waitFor()
  await button('Dismiss page guide').click()
  await button('Show page guide').click()
  await page.getByRole('heading', { name: 'Review the requirements', exact: true }).waitFor()
  await fit()
  assert.equal(await page.locator('.req').count(), 7)
  await button('View in brief').click()
  assert.match(await dialog.locator('mark').innerText(), /booking website/)
  await page.keyboard.press('Escape')
  await link('Preview checklist.md').click()
  const preview = await page.locator('.check-preview pre').textContent()
  const initial = await download('Download checklist.md')
  assert.equal(initial, preview)
  for (const text of ['Missing', 'Unclear', 'REQ-001', 'MAT-001', 'Scope v1 · Draft'])
    assert.ok(initial.includes(text))
  await tab('Scope approval')
  await link('Review requirements').waitFor()
  assert.equal(await button('Approve scope v1').count(), 0)

  // Edited drafts must survive a reload and preserve the actual text sent to history.
  await tab('Clarification email')
  const subject = 'Workshop booking decisions'
  const body = (await textbox('Message').inputValue()) + '\n\nPlease reply this week.'
  assert.match(body, /3\. /)
  await textbox('Subject').fill(subject)
  await textbox('Message').fill(body)
  await page.getByText('Draft saved', { exact: true }).waitFor()
  await page.reload()
  assert.equal(await textbox('Subject').inputValue(), subject)
  assert.equal(await textbox('Message').inputValue(), body)
  await button('Copy email').click()
  const fullEmail = 'Subject: ' + subject + '\n\n' + body
  assert.equal(await textbox('Email to copy').inputValue(), fullEmail)
  await submit('Done')
  await button('Save to history').click()
  await page.getByText('Email saved to history', { exact: true }).waitFor()
  const before = await project()
  assert.equal(before.history[0].type, 'email')
  assert.equal(before.history[0].body, fullEmail)

  // Save one partial answer, one full answer and leave one unresolved.
  await tab('Replies')
  await page.getByRole('heading', { name: 'Resolve open questions' }).waitFor()
  await button('View example').click()
  assert.match(await page.getByLabel('Demo client reply').inputValue(), /Stripe/)
  await button('Use demo reply').click()
  assert.match(await textbox('Reply text').inputValue(), /Stripe/)
  await textbox('Reply text').fill(sampleBrief.reply)
  const original = sampleBrief.reply
  await button('Match answers').click()
  await answerFields.first().waitFor()
  assert.equal(await answerFields.count(), 3)
  for (const field of await answerFields.all()) assert.ok((await field.inputValue()).trim())
  const partial = 'Use Stripe. Deposit amount pending.'
  await answerFields.first().fill(partial)
  await page.getByRole('checkbox').first().check()
  await answerFields.last().fill('')
  await fit()
  await button('Edit reply').click()
  await button('Match answers').click()
  assert.equal(await answerFields.first().inputValue(), partial)
  assert.equal(await answerFields.last().inputValue(), '')
  assert.ok(await page.getByRole('checkbox').first().isChecked())
  await button('Apply answers').click()
  await savedReply()
  const reviewed = await project()
  const open = reviewed.requirements.filter((r) => r.status !== 'Confirmed')
  assert.equal(open.length, 2)
  assert.equal(open[0].status, 'Unclear')
  assert.equal(open[0].answer, partial)
  assert.equal(open[1].answer, undefined)
  assert.ok(reviewed.history[0].body.includes(original))
  assert.ok(reviewed.history[0].body.includes(partial))

  await tab('Clarification email')
  await page.locator('.cor-alert').waitFor()
  assert.equal(await textbox('Subject').inputValue(), subject)
  await button('Regenerate').click()
  await page.locator('.cor-alert').waitFor({ state: 'hidden' })
  assert.notEqual(await textbox('Subject').inputValue(), subject)
  assert.ok((await project()).history[0].body.includes(body))
  await tab('Replies')
  await textbox('Reply text').waitFor()
  await textbox('Reply text').fill(
    '1. Charge the full fee using Stripe.\n2. Mira will test and approve the site.',
  )
  await button('Match answers').click()
  await button('Apply answers').click()
  await savedReply()
  assert.equal((await project()).requirements.filter((r) => r.status === 'Confirmed').length, 7)
  console.log(width, 'Brief analysis, evidence, checklist, edited email and reviewed replies passed.')

  await link('Track materials').click()
  const material = page.locator('.state-select select').first()
  for (const status of ['Received', 'Reviewed']) {
    await material.selectOption(status)
    await page.locator('.state-select').first().locator('.badge').filter({ hasText: status }).waitFor()
    assert.equal((await project()).materials[0].status, status)
  }
  await button('Add material').click()
  await dialog.getByRole('textbox').first().fill('Pricing table')
  await submit('Add material')
  await fit()
  await tab('Scope approval')
  await button('Approve scope v1').click()
  await dialog.getByRole('textbox').fill('Approved for launch')
  await submit('Confirm approval')
  const approved = await download('Download v1')
  for (const text of ['Approved for launch', 'Stripe', 'Pricing table', 'Reviewed', 'Scope v1 · Approved'])
    assert.ok(approved.includes(text))
  await page.reload()
  await button('Download v1').waitFor()

  // An unstructured message with no remaining questions should only append to history.
  await tab('Replies')
  await textbox('Reply text').fill('Thanks for the update.')
  await button('Save reply').click()
  await savedReply()
  assert.equal((await project()).history[0].body, 'Thanks for the update.')
  await tab('Scope approval')
  assert.equal(await download('Download v1'), approved)

  await tab('Requirements')
  await button('Edit').click()
  await dialog.getByRole('textbox').first().fill('Revised project title')
  await submit('Save changes')
  await tab('Scope approval')
  await button('Approve scope v2').waitFor()
  await page.locator('button.snapshot').first().click()
  assert.equal(await download('Download v1'), approved)
  await button('Back to current scope').click()
  await button('Approve scope v2').click()
  await submit('Confirm approval')
  assert.match(await download('Download v2'), /Revised project title/)
  assert.deepEqual(
    (await project()).approvals.map((a) => a.version),
    [2, 1],
  )
  await tab('History')
  await page.getByRole('combobox', { name: 'Filter history' }).selectOption('Replies')
  const firstReply = page.locator('.history-list details').last()
  await firstReply.locator('summary').click()
  assert.ok((await firstReply.locator('.history-text').innerText()).includes(original))
  await fit()
  console.log(width, 'Material tracking, immutable approvals, downloads and project history passed.')

  await link('Dashboard').click()
  await button('New project').click()
  await dialog.locator('[name=project]').fill('Test shop')
  await dialog
    .locator('#brief')
    .fill(
      'Create a landing page for our bookshop. Include our address, a map and a newsletter signup. We may need an online store. We will send our photos Friday.',
    )
  await submit('Analyze brief')
  await page.getByRole('heading', { name: 'Test shop', level: 1 }).waitFor()
  const shop = await project()
  assert.equal(shop.engine, 'rules')
  assert.ok(shop.requirements.some((r) => r.status === 'Confirmed' && shop.brief.includes(r.evidence)))
  assert.ok(shop.requirements.some((r) => r.status !== 'Confirmed'))
  await button('Add requirement').click()
  const title = 'Take orders by phone'
  await dialog.locator('input').fill(title)
  await dialog.locator('select').selectOption('Confirmed')
  await submit('Add requirement')
  await page.getByText(title, { exact: true }).waitFor()
  await button('Edit').click()
  await button('Remove requirement').click()
  await submit('Remove requirement')
  assert.equal(await page.getByText(title, { exact: true }).count(), 0)
  assert.deepEqual((await project()).requirements, shop.requirements)
  await tab('Replies')
  await textbox('Reply text').fill('Thank you for this summary.')
  await button('Match answers').click()
  await page.getByText('Matched with fallback rules').waitFor()
  await button('Save reply').click()
  await savedReply()
  assert.deepEqual((await project()).requirements, shop.requirements)

  // Both projects were created above. The workshop is approved and the shop is still in review.
  await link('Dashboard').click()
  const names = page.locator('.project-card h3')
  await page.getByRole('combobox', { name: 'Sort projects' }).selectOption('Project name')
  assert.deepEqual(await names.allTextContents(), [sampleBrief.name, shop.name])
  await fit()
  await page.getByRole('button', { name: /^Approved/ }).click()
  assert.deepEqual(await names.allTextContents(), [sampleBrief.name])
  await page.getByRole('searchbox', { name: 'Search projects' }).fill(shop.name)
  await button('Clear search and filters').click()
  assert.equal(await names.count(), 2)
  await button('Grid view').click()
  await button('Star ' + shop.name).click()
  await page.reload()
  await page.locator('.project-grid').waitFor()
  assert.equal(await button('Unstar ' + shop.name).getAttribute('aria-pressed'), 'true')
  await fit()
  await button('List view').click()
  await page.locator('.project-list').waitFor()
  if (await button('Open navigation').isVisible()) await button('Open navigation').click()
  await page.getByRole('link', { name: /^Starred/ }).click()
  await page.getByRole('heading', { name: 'Starred projects' }).waitFor()
  assert.deepEqual(await names.allTextContents(), [shop.name])
  await button('Unstar ' + shop.name).click()
  await link('Browse projects').click()
  await link('View all').click()
  await page.getByRole('heading', { name: 'Activity', exact: true }).waitFor()
  const events = await page.locator('.activity-row .event-project').allTextContents()
  assert.ok(events.includes(sampleBrief.name) && events.includes(shop.name))
  await fit()
  await page.keyboard.press('Control+k')
  await dialog.getByRole('searchbox').fill(sampleBrief.client)
  await page.keyboard.press('Enter')
  await page.getByRole('heading', { name: sampleBrief.name, level: 1 }).waitFor()
  console.log(width, 'Dashboard filtering, layouts, starred projects, activity and quick search passed.')
  await exerciseCodeReview({page, tab, button, fit, project, otherId: shop.id})
  await page.goto(url + '/#/dashboard')
  await page.getByRole('heading', {name:'Project overview'}).waitFor()
  await page.locator('.project-card').filter({hasText:shop.name}).waitFor()
  const shopCard = page.locator('.project-card').filter({hasText:shop.name})
  await button('Star ' + shop.name).click()
  const deleteButton = () => shopCard.getByRole('button', {name:'Delete project ' + shop.name,exact:true})
  await deleteButton().click()
  await dialog.getByRole('heading', {name:'Delete project?'}).waitFor()
  assert.match(await dialog.innerText(), /permanently removed/)
  await dialog.getByRole('button', {name:'Cancel',exact:true}).click()
  await dialog.waitFor({state:'hidden'})
  assert.equal(await page.locator('.project-card').count(), 2)
  const records = async () => page.evaluate(() => new Promise((resolve,reject) => {
    const req=indexedDB.open('briefready-workspace',1)
    req.onerror=()=>reject(req.error)
    req.onsuccess=()=>{const db=req.result;const get=db.transaction('projects').objectStore('projects').getAll();get.onsuccess=()=>{db.close();resolve(get.result)};get.onerror=()=>reject(get.error)}
  }))
  assert.equal((await records()).length,2)
  await deleteButton().click()
  await dialog.getByRole('heading', {name:'Delete project?'}).waitFor()
  // Simulate an edit saved in another tab after the dashboard loaded.
  await page.evaluate(projectId=>new Promise((resolve,reject)=>{
    const req=indexedDB.open('briefready-workspace',1)
    req.onsuccess=()=>{const db=req.result;const tx=db.transaction('projects','readwrite');const store=tx.objectStore('projects');const get=store.get(projectId);
      get.onsuccess=()=>store.put({...get.result,revision:get.result.revision+1})
      tx.oncomplete=()=>{db.close();resolve()};tx.onerror=()=>reject(tx.error)}
    req.onerror=()=>reject(req.error)
  }),shop.id)
  await dialog.getByRole('button',{name:'Delete project',exact:true}).click()
  await dialog.getByRole('alert').waitFor()
  assert.match(await dialog.getByRole('alert').innerText(),/changed elsewhere/)
  assert.equal((await records()).length,2)
  await dialog.getByRole('button',{name:'Cancel',exact:true}).click()
  await page.reload()
  await deleteButton().waitFor()
  // Grid and list both expose the action, and the modal names the exact selection.
  await button('Grid view').click()
  await fit()
  await deleteButton().click()
  await dialog.getByRole('button',{name:'Delete project',exact:true}).click()
  await dialog.waitFor({state:'hidden'})
  await page.getByText('Project deleted.',{exact:true}).waitFor()
  assert.equal(await shopCard.count(),0)
  assert.equal((await records()).length,1)
  assert.ok((await records()).every(p=>p.id!==shop.id && p.name===sampleBrief.name))
  assert.ok(await page.evaluate(id=>!JSON.parse(localStorage.getItem('br:starred')||'[]').includes(id),shop.id))
  await page.reload()
  await page.locator('.project-card').waitFor()
  assert.deepEqual(await page.locator('.project-card h3').allTextContents(),[sampleBrief.name])
  await page.goto(url + '/#/project/'+shop.id+'/requirements')
  await page.getByText('Project not found. Open the dashboard to choose a project.',{exact:true}).waitFor()
  console.log(width,'px deletion cancel, stale-revision protection, exact project removal, star cleanup and persistent reload passed.')
  assert.deepEqual(errors, [])
  console.log(width, 'Custom brief, manual edits and browser error checks passed.')
}

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined })
try {
  for (const width of [1312, 375]) {
    await withServer(async (url) => {
      const scenarios = process.argv.includes('--bakery-only') ? [exerciseBakeryDemo] : [exercise, exerciseBakeryDemo]
      for (const scenario of scenarios) {
        const page = await browser.newPage({
          viewport: { width, height: 850 },
          reducedMotion: 'reduce',
          acceptDownloads: true,
          hasTouch: scenario === exerciseBakeryDemo && width < 500,
        })
        try {
          await scenario(page, url, width)
        } catch (error) {
          console.error('Workflow failed:', scenario.name, width, 'px on', page.url())
          console.error((await page.locator('body').innerText()).slice(-1800))
          throw error
        } finally {
          await page.close()
        }
      }
    })
  }
} finally {
  await browser.close()
}
