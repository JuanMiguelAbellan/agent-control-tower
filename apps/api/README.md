# control-tower-api

Orchestrates one agent over two real MCP servers, records every run, and runs
[agent-quality](../../packages/agent-quality)'s scenarios against the live agent on demand.

## What it wires together

- [mcp-agent-bridge](../../packages/mcp-agent-bridge) connects to
  [docs-search-mcp](https://github.com/JuanMiguelAbellan/docs-search-mcp) (serving the bundled
  `fixtures/docs/`) and [mcp-write-safe](https://github.com/JuanMiguelAbellan/mcp-write-safe) (its
  own task store, persisted to `--tasks-file` if given), each as its own subprocess over stdio, and
  merges their tools into one list for a single `react-agent-loop` agent.
- Every chat turn is recorded as a **trace**: each tool call, its result or error, how long it took,
  and the final answer — persisted and replayable from `GET /traces/:id`.
- `POST /evals/run` runs agent-quality's 10 scenarios against the *same* merged tools and persists the
  result, so `GET /evals` gives the dashboard a quality-over-time series against the real agent, not a
  static report run once.

## Endpoints

| Method & path | What |
|---|---|
| `GET /health` | liveness |
| `POST /chat` | `{message, model?, ollamaHost?}` → streams the trace over SSE (`step`, `done`/`error` events), then persists it |
| `GET /traces` / `GET /traces/:id` | history |
| `POST /evals/run` | `{model?, ollamaHost?}` → streams scenario progress over SSE, persists an eval run |
| `GET /evals` / `GET /evals/:id` | eval history (the quality-over-time data) |
| `GET /metrics/summary` | trace count, mean latency, tool-usage breakdown across recent traces |

No API key, no hosted model: the chat model is **your own local [Ollama](https://ollama.com)** —
same stance as every other project in this portfolio. `ollamaHost` defaults to
`http://127.0.0.1:11434`; this service doesn't run any inference itself, only orchestrates the agent
and the two MCP servers, so it stays cheap to host even always-on.

## Running it

```bash
npm install                  # also builds docs-search-mcp (registry) and mcp-write-safe (git dependency)
npm run typecheck
npm test                     # 14 tests — real subprocess connections to both MCP servers, no model needed
npm run build
npm start -- --port 3000 --file ./store.json --tasks-file ./tasks.json
```

Omit `--file`/`--tasks-file` to run fully in memory (nothing survives a restart) — useful for local
development, not for a deployment meant to keep history.

## Design notes

- **Dependency injection for the boundary with the outside world.** `buildServer({ connectServers,
  createChatClient, store })` takes both as functions, so the test suite exercises every route with a
  scripted `ChatClient` and fake tools — no live model, no subprocess — while `src/cli.ts` wires the
  real `connectMcpServers` and `createOllamaClient`. Three tests do spawn the real MCP servers
  (`test/mcpServers.test.ts`), the only place a real subprocess is in the loop.
- **MCP servers are reconnected per request, not held open.** Matches the project's "nothing running
  continuously beyond an idle listener" stance: each `/chat` or `/evals/run` call spawns both servers
  fresh and closes them when done, rather than keeping long-lived subprocess state around between
  requests.
- **Persistence is one JSON file, not a database.** Same pattern as mcp-write-safe's own `TaskStore`:
  good enough for a demo's history, and it avoids paying for (and babysitting) a separate hosted
  database for what is, at this scale, a small append-mostly log.

## Stack

TypeScript, Fastify, `mcp-agent-bridge`, `agent-quality`, `react-agent-loop`, Node's built-in test
runner.
