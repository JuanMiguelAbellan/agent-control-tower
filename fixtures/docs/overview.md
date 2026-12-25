# Agent Control Tower

A live dashboard for a tool-using agent. The agent runs the ReAct pattern (react-agent-loop) against
a chat model and has real MCP servers as its tools, connected over the actual protocol via
mcp-agent-bridge — not called in-process.

Two MCP servers are wired in by default:

- docs-search-mcp, read-only, search and read over this very folder of documents.
- mcp-write-safe, a task manager that supports writes safely: destructive actions need confirmation,
  deletes land in a recoverable trash, and every write is logged.

Every run is recorded as a trace: each tool call, its arguments, its result, and how long it took.
agent-quality runs a fixed set of scenarios against the live agent on a schedule, scoring tool
selection, argument correctness and whether it refuses what it should refuse — so the dashboard shows
a quality trend over time, against the real agent, not a one-off static report.
