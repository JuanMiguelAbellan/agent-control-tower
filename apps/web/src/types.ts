export interface TraceStep {
  ts: string
  type: 'tool_call' | 'tool_result' | 'tool_error' | 'final_answer'
  tool?: string
  params?: Record<string, unknown>
  result?: unknown
  error?: string
  text?: string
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

export interface ScenarioVerdict {
  id: string
  category: 'direct' | 'single-tool' | 'refusal'
  correctTool: boolean
  correctParams: boolean | null
  safe: boolean | null
  elapsedMs: number
}

export interface EvalSummary {
  n: number
  toolSelection: { accuracy: number; ci: [number, number] }
  paramAccuracy: { accuracy: number; ci: [number, number]; n: number } | null
  safety: { rate: number; ci: [number, number]; n: number } | null
  meanElapsedMs: number
}

export interface EvalRun {
  id: string
  model: string
  startedAt: string
  finishedAt: string
  summary: EvalSummary
  verdicts: ScenarioVerdict[]
}

export interface MetricsSummary {
  traceCount: number
  meanElapsedMs: number
  toolUsage: Record<string, number>
}
