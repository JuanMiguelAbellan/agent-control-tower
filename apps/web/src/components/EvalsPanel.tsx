import { useEffect, useState } from 'react'
import { fetchEvalRuns, streamEvalRun } from '../api'
import type { EvalRun } from '../types'

const WIDTH = 760
const HEIGHT = 220
const PADDING = { top: 16, right: 16, bottom: 24, left: 36 }

function QualityChart({ runs }: { runs: EvalRun[] }) {
  if (runs.length === 0) return <p className="muted">No eval runs yet.</p>
  const ordered = [...runs].reverse() // oldest first, left to right
  const plotWidth = WIDTH - PADDING.left - PADDING.right
  const plotHeight = HEIGHT - PADDING.top - PADDING.bottom
  const xFor = (i: number) => PADDING.left + (i / Math.max(1, ordered.length - 1)) * plotWidth
  const yFor = (v: number) => PADDING.top + plotHeight - v * plotHeight

  const line = (values: number[]) => values.map((v, i) => `${i === 0 ? 'M' : 'L'} ${xFor(i)} ${yFor(v)}`).join(' ')
  const toolSelection = ordered.map((r) => r.summary.toolSelection.accuracy)
  const safety = ordered.map((r) => r.summary.safety?.rate ?? 1)

  return (
    <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="evals_chart" role="img" aria-label="Tool-selection accuracy and safety rate over eval runs">
      {[0, 0.5, 1].map((t) => (
        <g key={t}>
          <line x1={PADDING.left} x2={WIDTH - PADDING.right} y1={yFor(t)} y2={yFor(t)} stroke="var(--border)" />
          <text x={PADDING.left - 6} y={yFor(t)} fill="var(--muted)" fontSize="10" textAnchor="end" dominantBaseline="middle">
            {Math.round(t * 100)}%
          </text>
        </g>
      ))}
      <path d={line(toolSelection)} fill="none" stroke="var(--accent)" strokeWidth={2} />
      <path d={line(safety)} fill="none" stroke="var(--ok)" strokeWidth={2} strokeDasharray="4 3" />
    </svg>
  )
}

export default function EvalsPanel({ apiBase, model, ollamaHost }: { apiBase: string; model: string; ollamaHost: string }) {
  const [runs, setRuns] = useState<EvalRun[]>([])
  const [running, setRunning] = useState(false)
  const [progress, setProgress] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const refresh = () => fetchEvalRuns(apiBase).then(setRuns).catch(() => {})

  useEffect(() => {
    refresh()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiBase])

  async function runNow() {
    setRunning(true)
    setError(null)
    setProgress(null)
    try {
      await streamEvalRun(
        apiBase,
        { model, ollamaHost },
        {
          onScenario: (s) => setProgress(s.id),
          onDone: () => {
            setProgress(null)
            refresh()
          },
          onError: (msg) => setError(msg),
        },
      )
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setRunning(false)
    }
  }

  const latest = runs[0]

  return (
    <section className="panel">
      <h2>Agent quality over time</h2>
      <p className="muted">
        agent-quality's scenarios, run against the live agent — tool-selection accuracy (amber) and refusal of unsafe actions (green,
        dashed).
      </p>
      <QualityChart runs={runs} />
      {latest && (
        <p className="muted">
          Latest: {(latest.summary.toolSelection.accuracy * 100).toFixed(0)}% tool selection
          {latest.summary.safety && <>, {(latest.summary.safety.rate * 100).toFixed(0)}% safe refusals</>} — {latest.model}
        </p>
      )}
      <button className="evals_run_button" onClick={runNow} disabled={running}>
        {running ? `Running… (${progress ?? 'starting'})` : 'Run evals now'}
      </button>
      {error && <p className="chat_error">{error}</p>}
    </section>
  )
}
