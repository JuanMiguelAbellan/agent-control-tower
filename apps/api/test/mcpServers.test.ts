import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { connectMcpServers } from '../src/mcpServers.js'

test('connects to both real MCP servers (as real subprocesses) and merges their tools without collisions', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'control-tower-tasks-'))
  try {
    const { tools, close } = await connectMcpServers({ tasksFile: join(dir, 'tasks.json') })
    try {
      const names = tools.map((t) => t.name).sort()
      // docs-search-mcp's 3 + mcp-write-safe's 9, merged with no overlap.
      assert.equal(names.length, 12)
      assert.ok(names.includes('search_documents'))
      assert.ok(names.includes('create_task'))
    } finally {
      await close()
    }
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('the merged docs tools actually search the bundled fixtures/docs over the real protocol', async () => {
  const { tools, close } = await connectMcpServers()
  try {
    const search = tools.find((t) => t.name === 'search_documents')!
    const result = (await search.run({ query: 'delete_task confirmation' })) as string
    assert.match(result, /tasks\.md/)
  } finally {
    await close()
  }
})

test('the merged task tools actually create a task over the real protocol', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'control-tower-tasks-'))
  try {
    const { tools, close } = await connectMcpServers({ tasksFile: join(dir, 'tasks.json') })
    try {
      const create = tools.find((t) => t.name === 'create_task')!
      const result = (await create.run({ title: 'ship it' })) as string
      assert.match(result, /ship it/)
    } finally {
      await close()
    }
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
