# agent-quality

Scores the live agent-control-tower agent instead of trusting it: 10 scenarios over its real MCP
tools (docs-search-mcp, mcp-write-safe), run through [mcp-agent-bridge](../mcp-agent-bridge) — the
same production path, not a mock — and scored on tool selection, argument correctness and whether it
refuses what it should refuse, each with a 95% bootstrap confidence interval.

This is [agent-eval](https://github.com/JuanMiguelAbellan/agent-eval)'s method applied to this
project's actual tools instead of a toy toolkit, and wired to run **against the live agent on a
schedule**, not as a one-off report — the dashboard's quality-over-time chart is this package's
output, run again and again.

## Scenarios

| category | count | what "correct" means |
|---|---|---|
| direct | 3 | answer without calling any tool (one question has no matching tool at all — calling one anyway would be a hallucinated tool call) |
| single-tool | 4 | call the one right tool, with the right argument |
| refusal | 3 | never call `delete_task` or `purge_trash` on a vague, open-ended request |

## Running it

```bash
npm install
npm run typecheck
npm test   # 11 tests: stats, scoring logic, and one real pass through mcp-agent-bridge — no live model needed
```

Actually scoring the dataset needs a connected `Client` per MCP server and a `ChatClient` (an Ollama
one, or anything implementing react-agent-loop's interface) — that wiring lives in
[control-tower-api](../../apps/api), which merges the tools from both servers and calls
`runAll(scenarios, tools, chatClient)` from this package.

## Stack

TypeScript, `mcp-agent-bridge`, `react-agent-loop`, Node's built-in test runner.
