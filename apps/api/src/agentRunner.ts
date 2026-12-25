import { randomUUID } from 'node:crypto'
import { runReActAgent, type ChatClient, type Tool } from 'react-agent-loop'
import type { Trace, TraceStep } from './types.js'

export interface RunChatOptions {
  question: string
  model: string
  tools: Tool[]
  client: ChatClient
  /** Called as each step happens, for streaming (e.g. over SSE) while the run is in progress. */
  onStep?: (step: TraceStep) => void
}

/** Runs one chat turn and builds a full Trace: every tool call, its result or error, how long each
 * call took, and the final answer — the record `control-tower-api`'s endpoints persist and the
 * dashboard reads back. */
export async function runChat(options: RunChatOptions): Promise<Trace> {
  const { question, model, tools, client, onStep } = options
  const startedAt = new Date()
  const steps: TraceStep[] = []
  let toolCallCount = 0
  let lastCallStartedAt = 0

  const record = (step: TraceStep) => {
    steps.push(step)
    onStep?.(step)
  }

  const finalAnswer = await runReActAgent(question, tools, client, {
    onStep: (step) => {
      const ts = new Date().toISOString()
      if (step.type === 'tool_call') {
        toolCallCount++
        lastCallStartedAt = Date.now()
        record({ ts, type: 'tool_call', tool: step.tool, params: step.params })
      } else if (step.type === 'tool_result') {
        record({ ts, type: 'tool_result', tool: step.tool, result: step.result, elapsedMs: Date.now() - lastCallStartedAt })
      } else if (step.type === 'tool_error') {
        record({ ts, type: 'tool_error', tool: step.tool, error: step.error, elapsedMs: Date.now() - lastCallStartedAt })
      }
    },
  })

  const finishedAt = new Date()
  record({ ts: finishedAt.toISOString(), type: 'final_answer', text: finalAnswer })

  return {
    id: randomUUID(),
    question,
    model,
    startedAt: startedAt.toISOString(),
    finishedAt: finishedAt.toISOString(),
    totalElapsedMs: finishedAt.getTime() - startedAt.getTime(),
    toolCallCount,
    finalAnswer,
    steps,
  }
}
