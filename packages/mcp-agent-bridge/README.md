# mcp-agent-bridge

Connects a [react-agent-loop](https://www.npmjs.com/package/react-agent-loop) agent to a real
[MCP](https://modelcontextprotocol.io) server — over the actual protocol, not by calling the
server's code in-process.

Every agent in my other projects (agent-cli, agent-eval) hands `runReActAgent` a list of `Tool`
objects built by hand, in the same process. That's fine for tools you wrote yourself, but it means
none of them actually exercise MCP as a client — only [docs-search-mcp](https://github.com/JuanMiguelAbellan/docs-search-mcp)
and [mcp-write-safe](https://github.com/JuanMiguelAbellan/mcp-write-safe) exercise it as a *server*.
This is the other half: point it at any MCP server (one of mine, or anyone else's) and get back a
`Tool[]` an agent can use immediately, with the actual `tools/call` round-trip happening underneath.

## What it does

```ts
import { connectStdioServer, mcpToolsAsAgentTools } from 'mcp-agent-bridge'
import { runReActAgent, createOllamaClient } from 'react-agent-loop'

const client = await connectStdioServer({ command: 'node', args: ['dist/cli.js', './my-docs'] })
const tools = await mcpToolsAsAgentTools(client)

const answer = await runReActAgent('what does the README say about auth?', tools, createOllamaClient({
  host: 'http://localhost:11434',
  model: 'qwen2.5:3b',
}))
```

- **`mcpToolsAsAgentTools(client)`** lists every tool the server advertises and wraps each one: calling it
  performs a real `tools/call`, and an MCP result with `isError: true` is raised as a thrown error —
  react-agent-loop's own retry/replan behaviour for a failed tool call, instead of the agent reading a
  failure as a success.
- **`schemaToHint(inputSchema)`** turns an MCP tool's JSON Schema into the plain-text parameter hint
  react-agent-loop shows the model (e.g. `{"city": string}`), including required/optional fields,
  enums, arrays and descriptions — good enough for the model to read, not a schema round-trip.
- **`connectStdioServer(options)`** is a small convenience for the common case: spawn a server as a
  subprocess over stdio and get back a connected `Client`.

## Tests

```bash
npm install
npm run typecheck
npm test   # 11 tests, against a tiny in-process fake MCP server over InMemoryTransport — no subprocess
```

Also checked by hand against the real [docs-search-mcp](https://github.com/JuanMiguelAbellan/docs-search-mcp)
CLI over a real stdio subprocess, with `runReActAgent` driving it end to end — the protocol round-trip
isn't only exercised through the in-memory fake.

## Stack

TypeScript, `@modelcontextprotocol/sdk`, `react-agent-loop`, Node's built-in test runner.
