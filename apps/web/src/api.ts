import type { EvalRun, MetricsSummary, Trace, TraceStep } from './types'

export interface SseHandlers {
  onEvent?: (event: string, data: unknown) => void
  onDone?: (data: unknown) => void
  onError?: (message: string) => void
}

/** Consumes a `text/event-stream` POST response by hand: the browser's native `EventSource` can only
 * do GET, and this needs a JSON body (the chat message, the model, the Ollama host). */
export async function streamSse(url: string, body: unknown, handlers: SseHandlers): Promise<void> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!res.body) throw new Error('response has no body to stream')

  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''

  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })

    let boundary: number
    while ((boundary = buffer.indexOf('\n\n')) >= 0) {
      const chunk = buffer.slice(0, boundary)
      buffer = buffer.slice(boundary + 2)
      const eventLine = chunk.split('\n').find((l) => l.startsWith('event: '))
      const dataLine = chunk.split('\n').find((l) => l.startsWith('data: '))
      if (!eventLine || !dataLine) continue

      const event = eventLine.slice('event: '.length)
      const data = JSON.parse(dataLine.slice('data: '.length))
      if (event === 'done') handlers.onDone?.(data)
      else if (event === 'error') handlers.onError?.((data as { message: string }).message)
      else handlers.onEvent?.(event, data)
    }
  }
}

export interface ChatHandlers {
  onStep?: (step: TraceStep) => void
  onDone?: (traceId: string) => void
  onError?: (message: string) => void
}

export function streamChat(apiBase: string, body: { message: string; model?: string; ollamaHost?: string }, handlers: ChatHandlers) {
  return streamSse(`${apiBase}/chat`, body, {
    onEvent: (event, data) => {
      if (event === 'step') handlers.onStep?.(data as TraceStep)
    },
    onDone: (data) => handlers.onDone?.((data as { traceId: string }).traceId),
    onError: handlers.onError,
  })
}

export interface EvalRunHandlers {
  onScenario?: (scenario: { id: string; question: string }) => void
  onDone?: (run: EvalRun) => void
  onError?: (message: string) => void
}

export function streamEvalRun(apiBase: string, body: { model?: string; ollamaHost?: string }, handlers: EvalRunHandlers) {
  return streamSse(`${apiBase}/evals/run`, body, {
    onEvent: (event, data) => {
      if (event === 'scenario') handlers.onScenario?.(data as { id: string; question: string })
    },
    onDone: (data) => handlers.onDone?.(data as EvalRun),
    onError: handlers.onError,
  })
}

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`${url} -> HTTP ${res.status}`)
  return (await res.json()) as T
}

export const fetchTraces = (apiBase: string, limit = 50) => getJson<{ traces: Trace[] }>(`${apiBase}/traces?limit=${limit}`).then((r) => r.traces)
export const fetchTrace = (apiBase: string, id: string) => getJson<Trace>(`${apiBase}/traces/${id}`)
export const fetchEvalRuns = (apiBase: string, limit = 50) => getJson<{ evalRuns: EvalRun[] }>(`${apiBase}/evals?limit=${limit}`).then((r) => r.evalRuns)
export const fetchMetrics = (apiBase: string) => getJson<MetricsSummary>(`${apiBase}/metrics/summary`)
