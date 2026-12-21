import { test } from 'node:test'
import assert from 'node:assert/strict'
import { handleAi } from '../server/ai-route.ts'
import { questions } from '../src/model.ts'

const brief = 'Build a responsive website for our bakery. Include a product catalog and a contact form. We might need online payments. We will send the logo on Friday. We would like to launch soon.'
const reply = 'Yes, online payments are required using Stripe.\nThe launch deadline is March 9, 2027.\nAlex will give final approval after reviewing the site.'
const request = (data) => new Request('https://briefready.example/api/ai', {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data),
})

test('API prepares a project and matches all demo answers without credentials', async () => {
  const created = await handleAi(request({ action:'create', brief: { name:'Bakery', client:'Alex', brief } }), {})
  assert.equal(created.status, 201)
  const { project } = await created.json()
  assert.equal(project.engine, 'rules')
  assert.equal(questions(project).length, 3)
  const response = await handleAi(request({ action:'match', text: reply, questions:questions(project) }), {})
  assert.equal(response.status, 200)
  assert.equal(Object.keys((await response.json()).answers).length, 3)
})

test('Evon uses the expected endpoint, key and model for both tasks', async (t) => {
  let calls = 0
  t.mock.method(globalThis,'fetch', async (url, options) => {
    calls++
    assert.equal(String(url), 'https://api.vachana.ai/v1/chat/completions')
    assert.equal(options.headers.Authorization, 'Bearer test-key')
    const body = JSON.parse(options.body)
    assert.equal(body.model, 'evon-v3.5')
    assert.equal(body.reasoning_effort, 'none')
    const data = JSON.parse(body.messages[1].content)
    const value = data.statements
      ? { clear:data.statements.map(s => s.line), unclear:[], missing:[], materials:[] }
      : { matches:data.questions.map((q,i) => ({ question:q.number, line:i+1 })) }
    return Response.json({ choices:[{ finish_reason:'stop', message:{ content:JSON.stringify(value) } }] })
  })
  const env = { GNANI_API_KEY:'test-key' }
  const created = await handleAi(request({ action:'create', brief: { name:'Bakery', client:'Alex', brief } }), env)
  const { project } = await created.json()
  assert.equal(project.engine, 'evon-v3.5')
  const matched = await handleAi(request({ action:'match', text:reply, questions:questions(project) }), env)
  assert.equal((await matched.json()).engine, 'evon-v3.5')
  assert.equal(calls, 2)
})
