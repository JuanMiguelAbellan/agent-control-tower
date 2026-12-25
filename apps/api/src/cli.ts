#!/usr/bin/env node
import { createOllamaClient } from 'react-agent-loop'
import { buildServer } from './server.js'
import { ControlTowerStore } from './store.js'
import { connectMcpServers } from './mcpServers.js'

function option(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`)
  return i >= 0 ? process.argv[i + 1] : undefined
}

async function main() {
  const port = Number(option('port') ?? process.env.PORT ?? 3000)
  const file = option('file') ?? process.env.STORE_FILE
  const tasksFile = option('tasks-file') ?? process.env.TASKS_FILE

  const store = await ControlTowerStore.load(file)
  const app = buildServer({
    store,
    connectServers: () => connectMcpServers({ tasksFile }),
    createChatClient: (model, ollamaHost) => createOllamaClient({ host: ollamaHost ?? 'http://127.0.0.1:11434', model }),
    defaultModel: process.env.DEFAULT_MODEL ?? 'qwen2.5:3b',
  })

  await app.listen({ port, host: '0.0.0.0' })
  console.log(`[control-tower-api] listening on :${port}${file ? `, persisting to ${file}` : ' (in-memory only)'}`)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
