// Exercises production UI, a real deflated ZIP/worker, and the real FastAPI MCP route.
// Only GitHub's network boundary is replaced by tests/github_browser_fixture.py.
import assert from 'node:assert/strict'
import { zipFixture } from './source-zip-fixture.mjs'

export async function exerciseCodeReview({page, tab, button, fit, project, otherId}) {
  await tab('Code verification')
  const report = page.getByRole('region', {name: 'Requirement evidence'})
  const empty = () => report.getByText('No source scanned yet.').waitFor()
  const zone = page.locator('[data-zip-dropzone]')
  const found = () => report.locator('summary').filter({hasText: 'Revised project title'})
  const source = 'export function revisedProjectTitle() { return "round3-local-marker"; }'
  const zip = {name: 'review-fixture.zip', mimeType: 'application/zip', buffer: zipFixture([
    {path:'src/title.ts', text: '\n' + source},
    {path:'dist/generated.js', text:'const unused = true;'},
  ])}
  const postPaths = []
  const observer = req => { if (req.method() === 'POST') postPaths.push(new URL(req.url()).pathname) }
  page.on('request', observer)
  try {
    const approvedProject = await project()
    await empty()
    assert.match(await report.getByLabel('Scope to compare').locator('option:checked').innerText(), /Approved v2/)
    await page.getByLabel('Source ZIP', {exact:true}).setInputFiles(zip)
    await report.getByText(/ZIP · review-fixture.zip/).waitFor()
    await page.locator('[data-zip-state=loaded]').waitFor()
    assert.match(await zone.innerText(), /ZIP loaded.*review-fixture.zip/s)
    assert.match(await found().innerText(), /Evidence found/)
    await found().click()
    await report.getByText('src/title.ts:2', {exact: true}).waitFor()
    await report.getByText(source, {exact: true}).waitFor()
    await report.getByLabel('Scope to compare').selectOption('1')
    assert.equal(await found().count(), 0, 'Older scope retains its original requirements')
    await report.getByLabel('Scope to compare').selectOption('latest')
    await fit()
    assert.deepEqual(postPaths, [], 'No ZIP or evidence is posted')
    await tab('History')
    await tab('Code verification')
    await report.getByText(/ZIP · review-fixture.zip/).waitFor()
    await button('Clear scan').click()
    await empty()

    await page.locator('[data-zip-state=empty]').waitFor()
    await page.getByLabel('Source ZIP', {exact:true}).setInputFiles({name:'broken.zip',mimeType:'application/zip',buffer:Buffer.from('not a zip')})
    await page.locator('[data-zip-state=error]').waitFor()
    assert.match(await zone.innerText(), /ZIP not loaded.*broken.zip/s)
    assert.equal(await zone.locator('.zip-received-check').count(),0)
    await empty()
    await page.getByLabel('Source ZIP', {exact:true}).setInputFiles(zip)
    await page.locator('[data-zip-state=loaded]').waitFor()
    assert.match(await zone.innerText(), /ZIP loaded.*review-fixture.zip/s)

    // The same project can switch inputs. Credentials enter only an HTTP header;
    // a synthetic token is discarded without ever contacting a real provider.
    await button('GitHub MCP').click()
    await page.getByLabel('Repository (owner/repo)').fill('fixture/studio')
    await page.getByLabel('Commit SHA').fill('a'.repeat(40))
    await page.getByLabel('Source file paths (one per line)').fill('src/title.ts')
    const token = page.getByLabel('Fine-grained access token')
    await token.fill('github_pat_' + 'syntheticbrowserfixture')
    await page.getByRole('checkbox', {name: /I authorize this one-time read/}).check()
    await button('Read selected files').click()
    await report.getByText(/GitHub · fixture\/studio@aaaaaaaa/).waitFor()
    assert.equal(await token.inputValue(), '')
    assert.match(await found().innerText(), /Evidence found/)
    await found().click()
    await report.getByText('src/title.ts:1', {exact:true}).waitFor()
    await report.getByText(/export function revisedProjectTitle.*round3-offline-mcp/).waitFor()
    assert.deepEqual(await project(), approvedProject, 'No source, credentials, or report is stored in the project')
    assert.deepEqual(postPaths, ['/api/github_scan'])
    await fit()

    const here = page.url()
    await page.evaluate(id => { location.hash = '#/project/' + id + '/verification' }, otherId)
    await page.getByRole('heading', {name:'Test shop',level:1}).waitFor()
    await empty()
    await page.goto(here)
    await page.getByRole('heading', {name: approvedProject.name, level:1}).waitFor()
    await empty()
    await page.getByLabel('Source ZIP', {exact:true}).setInputFiles(zip)
    await report.getByText(/ZIP · review-fixture.zip/).waitFor()
    await page.reload()
    await empty()
    console.log('Code review passed: ZIP worker, pinned MCP read (mock upstream), scope versions, citations, project isolation and reload.')
  } finally {
    page.off('request', observer)
  }
}
