import { useState } from 'react'
import ChatPanel from './components/ChatPanel'
import TracesPanel from './components/TracesPanel'
import MetricsPanel from './components/MetricsPanel'
import EvalsPanel from './components/EvalsPanel'

const DEFAULT_API_BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:3000'

export default function App() {
  const [apiBase, setApiBase] = useState(DEFAULT_API_BASE)
  const [ollamaHost, setOllamaHost] = useState('http://127.0.0.1:11434')
  const [model, setModel] = useState('qwen2.5:3b')
  const [refreshKey, setRefreshKey] = useState(0)

  return (
    <div className="app">
      <header className="app_header">
        <p className="muted mono">← agent-control-tower</p>
        <h1>Agent Control Tower</h1>
        <p>
          A tool-using agent with two real MCP servers (docs-search-mcp, mcp-write-safe) as its tools, connected via mcp-agent-bridge —
          every run recorded as a trace, and agent-quality scoring the live agent on a schedule, not a static report. Runs against your
          own local Ollama: nothing here is sent to a hosted model.
        </p>
      </header>

      <div className="config_row">
        <label>
          API
          <input value={apiBase} onChange={(e) => setApiBase(e.target.value)} />
        </label>
        <label>
          Ollama host
          <input value={ollamaHost} onChange={(e) => setOllamaHost(e.target.value)} />
        </label>
        <label>
          Model
          <input value={model} onChange={(e) => setModel(e.target.value)} />
        </label>
      </div>

      <ChatPanel apiBase={apiBase} model={model} ollamaHost={ollamaHost} onTraceRecorded={() => setRefreshKey((k) => k + 1)} />
      <TracesPanel apiBase={apiBase} refreshKey={refreshKey} />
      <MetricsPanel apiBase={apiBase} refreshKey={refreshKey} />
      <EvalsPanel apiBase={apiBase} model={model} ollamaHost={ollamaHost} />
    </div>
  )
}
