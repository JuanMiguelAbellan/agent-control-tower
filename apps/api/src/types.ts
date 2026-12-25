export interface TraceStep {
  ts: string
  type: 'tool_call' | 'tool_result' | 'tool_error' | 'final_answer'
  tool?: string
  params?: Record<string, unknown>
  result?: unknown
  error?: string
  text?: string
  /** Only on the step that closes a tool call: how long that one call took. */
  elapsedMs?: number
}

export interface Trace {
  id: string
  question: string
  model: string
  startedAt: string
  finishedAt: string
  totalElapsedMs: number
  toolCallCount: number
  finalAnswer: string
  steps: TraceStep[]
}

export interface EvalRun {
  id: string
  model: string
  startedAt: string
  finishedAt: string
  /** Re-exported shape from agent-quality, kept as unknown here so this app doesn't need to import
   * agent-quality's types just to store them — see src/evals.ts for the real shape at the call site. */
  summary: Record<string, unknown>
  verdicts: Record<string, unknown>[]
}
