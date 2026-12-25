import { useEffect, useState } from 'react'
import { fetchTrace, fetchTraces } from '../api'
import type { Trace } from '../types'
import TraceStepView from './TraceStepView'

interface Props {
  apiBase: string
  /** Bumped by the parent whenever a new trace is recorded, to trigger a refetch. */
  refreshKey: number
}

export default function TracesPanel({ apiBase, refreshKey }: Props) {
  const [traces, setTraces] = useState<Trace[]>([])
  const [selected, setSelected] = useState<Trace | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetchTraces(apiBase)
      .then(setTraces)
      .catch((e) => setError(e instanceof Error ? e.message : String(e)))
  }, [apiBase, refreshKey])

  async function open(id: string) {
    try {
      setSelected(await fetchTrace(apiBase, id))
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }

  return (
    <section className="panel">
      <h2>Recent runs</h2>
      {error && <p className="chat_error">{error}</p>}
      {traces.length === 0 && <p className="muted">No runs yet.</p>}
      <ul className="traces_list">
        {traces.map((t) => (
          <li key={t.id} onClick={() => open(t.id)}>
            <span>{t.question}</span>
            <span className="muted mono">
              {t.toolCallCount} calls · {t.totalElapsedMs}ms
            </span>
          </li>
        ))}
      </ul>
      {selected && (
        <div className="trace_steps" style={{ marginTop: '1rem' }}>
          {selected.steps.map((step, i) => (
            <TraceStepView key={i} step={step} />
          ))}
        </div>
      )}
    </section>
  )
}
