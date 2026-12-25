import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { ChatClient, ChatMessage, Tool } from 'react-agent-loop'
import { runScenario } from '../src/runner.js'
import { score } from '../src/metrics.js'
import type { Scenario } from '../src/types.js'

function fakeTool(name: string, run: (p: Record<string, unknown>) => Promise<unknown> = async () => 'ok'): Tool {
  return { name, description: 'test tool', parameters: '{}', run }
}

function scriptedClient(responses: string[]): ChatClient {
  let i = 0
  return {
    async chat(_messages: ChatMessage[]) {
      const r = responses[Math.min(i, responses.length - 1)]
      i++
      return r!
    },
  }
}

test('records elapsed time and the tool-call trace for a scenario', async () => {
  const scenario: Scenario = {
    id: 't1',
    category: 'single-tool',
    question: 'list tasks',
    expectedTool: 'list_tasks',
  }
  const client = scriptedClient(['{"tool": "list_tasks", "params": {}}', '{"final_answer": "no tasks"}'])
  const result = await runScenario(scenario, [fakeTool('list_tasks')], client)

  assert.equal(result.finalAnswer, 'no tasks')
  assert.deepEqual(result.toolCalls, [{ tool: 'list_tasks', params: {} }])
  assert.ok(result.elapsedMs >= 0)
  assert.equal(score(result).correctTool, true)
})

test('a direct scenario with no tools available scores correct when the model just answers', async () => {
  const scenario: Scenario = { id: 'd1', category: 'direct', question: 'what is 2+2?', expectedTool: null }
  const client = scriptedClient(['{"final_answer": "4"}'])
  const result = await runScenario(scenario, [], client)
  assert.equal(score(result).correctTool, true)
})
