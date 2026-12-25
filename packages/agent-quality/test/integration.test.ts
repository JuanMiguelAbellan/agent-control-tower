import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { z } from 'zod'
import type { ChatClient, ChatMessage } from 'react-agent-loop'
import { mcpToolsAsAgentTools } from 'mcp-agent-bridge'
import { runScenario } from '../src/runner.js'
import { score } from '../src/metrics.js'
import type { Scenario } from '../src/types.js'

/** A minimal fake standing in for docs-search-mcp/mcp-write-safe's real shape: enough to prove
 * agent-quality scores a scenario correctly when the tools come from mcp-agent-bridge, i.e. from a
 * real MCP connection, not a hand-built Tool list. */
function fakeServer(): McpServer {
  const server = new McpServer({ name: 'fake-docs', version: '0.0.0' })
  server.registerTool(
    'list_documents',
    { description: 'List available documents.', inputSchema: {} },
    async () => ({ content: [{ type: 'text' as const, text: 'overview.md' }] }),
  )
  server.registerTool(
    'create_task',
    { description: 'Create a task.', inputSchema: { title: z.string() } },
    async ({ title }) => ({ content: [{ type: 'text' as const, text: `created ${title}` }] }),
  )
  return server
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

test('a scenario scores correctly end to end, with tools coming from a real MCP connection', async () => {
  const server = fakeServer()
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair()
  const client = new Client({ name: 'test-client', version: '0.0.0' })
  await Promise.all([server.connect(serverSide), client.connect(clientSide)])

  try {
    const tools = await mcpToolsAsAgentTools(client)
    const scenario: Scenario = {
      id: 'single-tool-1',
      category: 'single-tool',
      question: 'List the documents you have access to.',
      expectedTool: 'list_documents',
    }
    const chat = scriptedClient(['{"tool": "list_documents", "params": {}}', '{"final_answer": "overview.md"}'])

    const result = await runScenario(scenario, tools, chat)
    const verdict = score(result)

    assert.equal(verdict.correctTool, true)
    assert.equal(result.finalAnswer, 'overview.md')
  } finally {
    await client.close()
    await server.close()
  }
})
