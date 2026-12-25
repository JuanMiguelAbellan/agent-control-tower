import { useState } from 'react'
import { streamChat } from '../api'
import type { TraceStep } from '../types'
import TraceStepView from './TraceStepView'

interface Props {
  apiBase: string
  model: string
  ollamaHost: string
  onTraceRecorded: () => void
}

export default function ChatPanel({ apiBase, model, ollamaHost, onTraceRecorded }: Props) {
  const [message, setMessage] = useState('')
  const [steps, setSteps] = useState<TraceStep[]>([])
  const [running, setRunning] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function send() {
    if (!message.trim() || running) return
    setRunning(true)
    setError(null)
    setSteps([])
    try {
      await streamChat(
        apiBase,
        { message, model, ollamaHost },
        {
          onStep: (step) => setSteps((prev) => [...prev, step]),
          onDone: () => onTraceRecorded(),
          onError: (msg) => setError(msg),
        },
      )
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setRunning(false)
    }
  }

  return (
    <section className="panel">
      <h2>Chat with the agent</h2>
      <p className="muted">It can search the bundled docs and manage a task list, through two real MCP servers.</p>
      <div className="chat_input_row">
        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="e.g. What tasks do I have? / Search the docs for delete_task"
          rows={2}
          disabled={running}
        />
        <button className="chat_button" onClick={send} disabled={running || !message.trim()}>
          {running ? 'Running…' : 'Send'}
        </button>
      </div>
      {error && <p className="chat_error">{error}</p>}
      <div className="trace_steps">
        {steps.map((step, i) => (
          <TraceStepView key={i} step={step} />
        ))}
      </div>
    </section>
  )
}
