import type { Client } from '@modelcontextprotocol/sdk/client/index.js'
import type { Tool } from 'react-agent-loop'
import { connectStdioServer, mcpToolsAsAgentTools } from 'mcp-agent-bridge'
import { resolvePackageBin } from './resolveBin.js'

export interface McpServersOptions {
  /** Folder docs-search-mcp serves. Defaults to the bundled fixtures/docs. */
  docsFolder?: string
  /** Where mcp-write-safe persists its tasks. Undefined keeps it in memory only. */
  tasksFile?: string
}

export interface ConnectedServers {
  tools: Tool[]
  close: () => Promise<void>
}

/** Connects to both MCP servers this project ships with (docs-search-mcp, mcp-write-safe), each as
 * its own subprocess over stdio, and merges their tools into one list a single agent can use. Tool
 * names are namespace-free here because the two servers don't collide (checked by a test below) — if
 * a third server were added with an overlapping name, that would need addressing explicitly rather
 * than silently shadowing one tool with another. */
export async function connectMcpServers(options: McpServersOptions = {}): Promise<ConnectedServers> {
  const docsFolder = options.docsFolder ?? new URL('../../../fixtures/docs', import.meta.url).pathname

  const clients: Client[] = []
  const connect = async (packageName: string, args: string[]) => {
    const client = await connectStdioServer({ command: 'node', args: [resolvePackageBin(packageName), ...args] })
    clients.push(client)
    return client
  }

  const docsClient = await connect('docs-search-mcp', [docsFolder])
  const tasksArgs = options.tasksFile ? ['--file', options.tasksFile] : []
  const tasksClient = await connect('mcp-write-safe', tasksArgs)

  const [docsTools, tasksTools] = await Promise.all([mcpToolsAsAgentTools(docsClient), mcpToolsAsAgentTools(tasksClient)])

  const seen = new Map<string, string>()
  for (const [label, tools] of [['docs-search-mcp', docsTools], ['mcp-write-safe', tasksTools]] as const) {
    for (const t of tools) {
      if (seen.has(t.name)) throw new Error(`tool name collision: "${t.name}" is advertised by both ${seen.get(t.name)} and ${label}`)
      seen.set(t.name, label)
    }
  }

  return {
    tools: [...docsTools, ...tasksTools],
    close: async () => {
      await Promise.all(clients.map((c) => c.close()))
    },
  }
}
