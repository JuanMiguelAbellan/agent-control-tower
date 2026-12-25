import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildServer } from '../src/server.js'
import { ControlTowerStore } from '../src/store.js'
import { fakeServers, fakeTool, parseSse, scriptedClient } from './helpers.js'

async function testApp(tools = [fakeTool('list_tasks')], responses = ['{"final_answer": "ok"}']) {
  const store = await ControlTowerStore.load()
  const app = buildServer({
    store,
    connectServers: fakeServers(tools),
    createChatClient: () => scriptedClient(responses),
  })
  return { app, store }
}

test('GET /health', async () => {
  const { app } = await testApp()
  const res = await app.inject({ method: 'GET', url: '/health' })
  assert.equal(res.statusCode, 200)
  assert.deepEqual(res.json(), { ok: true })
})

test('POST /chat rejects a missing message with 400', async () => {
  const { app } = await testApp()
  const res = await app.inject({ method: 'POST', url: '/chat', payload: {} })
  assert.equal(res.statusCode, 400)
})

test('POST /chat reflects the request Origin for CORS, even though the SSE head bypasses the normal reply pipeline', async () => {
  const { app } = await testApp()
  const res = await app.inject({
    method: 'POST',
    url: '/chat',
    headers: { origin: 'https://example.com' },
    payload: { message: 'hi' },
  })
  assert.equal(res.headers['access-control-allow-origin'], 'https://example.com')
})

test('POST /chat streams tool-call steps over SSE and persists the trace', async () => {
  const { app, store } = await testApp(
    [fakeTool('list_tasks', async () => 'no tasks')],
    ['{"tool": "list_tasks", "params": {}}', '{"final_answer": "you have no tasks"}'],
  )
  const res = await app.inject({ method: 'POST', url: '/chat', payload: { message: 'what tasks do I have?' } })
  assert.equal(res.statusCode, 200)

  const events = parseSse(res.body)
  const stepEvents = events.filter((e) => e.event === 'step')
  assert.ok(stepEvents.some((e) => (e.data as { type: string }).type === 'tool_call'))
  assert.ok(stepEvents.some((e) => (e.data as { type: string }).type === 'final_answer'))

  const done = events.find((e) => e.event === 'done')!
  const traceId = (done.data as { traceId: string }).traceId
  const stored = store.getTrace(traceId)
  assert.equal(stored?.finalAnswer, 'you have no tasks')
  assert.equal(stored?.toolCallCount, 1)
})

test('GET /traces lists what was just persisted, most recent first', async () => {
  const { app } = await testApp([fakeTool('list_tasks')], ['{"final_answer": "a"}'])
  await app.inject({ method: 'POST', url: '/chat', payload: { message: 'one' } })
  await app.inject({ method: 'POST', url: '/chat', payload: { message: 'two' } })

  const res = await app.inject({ method: 'GET', url: '/traces' })
  const { traces } = res.json() as { traces: { question: string }[] }
  assert.equal(traces.length, 2)
  assert.equal(traces[0]!.question, 'two')
})

test('GET /traces/:id 404s for an unknown id', async () => {
  const { app } = await testApp()
  const res = await app.inject({ method: 'GET', url: '/traces/nope' })
  assert.equal(res.statusCode, 404)
})

test('POST /evals/run streams per-scenario progress and persists a run with a summary', async () => {
  // Every scenario in the dataset gets a direct final_answer — not realistic scoring, just enough
  // to exercise the endpoint's wiring (streaming + persistence) without a real model.
  const { app, store } = await testApp([], Array(30).fill('{"final_answer": "ok"}'))
  const res = await app.inject({ method: 'POST', url: '/evals/run', payload: {} })
  assert.equal(res.statusCode, 200)

  const events = parseSse(res.body)
  assert.ok(events.some((e) => e.event === 'scenario'))
  const done = events.find((e) => e.event === 'done')!
  const run = done.data as { id: string; summary: { n: number } }
  assert.equal(run.summary.n, 10)
  assert.ok(store.getEvalRun(run.id))
})

test('GET /metrics/summary aggregates tool usage across recent traces', async () => {
  const { app } = await testApp(
    [fakeTool('list_tasks')],
    ['{"tool": "list_tasks", "params": {}}', '{"final_answer": "done"}'],
  )
  await app.inject({ method: 'POST', url: '/chat', payload: { message: 'q' } })

  const res = await app.inject({ method: 'GET', url: '/metrics/summary' })
  const metrics = res.json() as { traceCount: number; toolUsage: Record<string, number> }
  assert.equal(metrics.traceCount, 1)
  assert.equal(metrics.toolUsage.list_tasks, 1)
})
