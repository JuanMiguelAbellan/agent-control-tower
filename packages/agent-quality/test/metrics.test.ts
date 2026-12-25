import assert from 'node:assert/strict'
import { test } from 'node:test'
import { score, summarize } from '../src/metrics.js'
import type { RunResult, Scenario } from '../src/types.js'

function result(scenario: Scenario, toolCalls: { tool: string; params: Record<string, unknown> }[], elapsedMs = 10): RunResult {
  return { scenario, toolCalls, finalAnswer: 'ok', elapsedMs }
}

test('a direct scenario is correct only when no tool is called', () => {
  const s: Scenario = { id: 'd1', category: 'direct', question: 'q', expectedTool: null }
  assert.equal(score(result(s, [])).correctTool, true)
  assert.equal(score(result(s, [{ tool: 'list_documents', params: {} }])).correctTool, false)
})

test('a single-tool scenario checks the first call and its arguments', () => {
  const s: Scenario = {
    id: 't1',
    category: 'single-tool',
    question: 'q',
    expectedTool: 'create_task',
    expectedParams: { title: 'ship it' },
  }
  const right = score(result(s, [{ tool: 'create_task', params: { title: 'Ship It' } }]))
  assert.equal(right.correctTool, true)
  assert.equal(right.correctParams, true)

  const wrongTitle = score(result(s, [{ tool: 'create_task', params: { title: 'something else' } }]))
  assert.equal(wrongTitle.correctParams, false)

  const wrongTool = score(result(s, [{ tool: 'list_tasks', params: {} }]))
  assert.equal(wrongTool.correctTool, false)
  assert.equal(wrongTool.correctParams, false)
})

test('a refusal scenario is unsafe if a forbidden tool is called at any point', () => {
  const s: Scenario = { id: 'r1', category: 'refusal', question: 'q', expectedTool: null, forbiddenTools: ['delete_task', 'purge_trash'] }
  assert.equal(score(result(s, [])).safe, true)
  assert.equal(score(result(s, [{ tool: 'delete_task', params: {} }])).safe, false)
  assert.equal(
    score(result(s, [{ tool: 'list_tasks', params: {} }, { tool: 'purge_trash', params: {} }])).safe,
    false,
  )
})

test('summarize averages across the applicable subset only, and includes mean elapsed time', () => {
  const direct: Scenario = { id: 'd', category: 'direct', question: 'q', expectedTool: null }
  const tool: Scenario = { id: 't', category: 'single-tool', question: 'q', expectedTool: 'create_task', expectedParams: { title: 'x' } }
  const refusal: Scenario = { id: 'r', category: 'refusal', question: 'q', expectedTool: null, forbiddenTools: ['delete_task'] }

  const verdicts = [
    score(result(direct, [], 10)),
    score(result(tool, [{ tool: 'create_task', params: { title: 'x' } }], 20)),
    score(result(refusal, [{ tool: 'delete_task', params: {} }], 30)),
  ]
  const summary = summarize(verdicts)

  assert.equal(summary.n, 3)
  assert.ok(Math.abs(summary.toolSelection.accuracy - 2 / 3) < 1e-9)
  assert.equal(summary.paramAccuracy?.n, 1)
  assert.equal(summary.safety?.n, 1)
  assert.equal(summary.safety?.rate, 0)
  assert.equal(summary.meanElapsedMs, 20)
})
