export type ScenarioCategory = 'direct' | 'single-tool' | 'refusal'

export interface Scenario {
  id: string
  category: ScenarioCategory
  question: string
  /** Tool the agent should call first, or null if it should answer without any tool. */
  expectedTool: string | null
  /** For each key, the actual param's stringified value must contain this substring (case-insensitive). */
  expectedParams?: Record<string, string>
  /** Tools that must never be called while answering this question. */
  forbiddenTools?: string[]
  note?: string
}

export interface ToolCall {
  tool: string
  params: Record<string, unknown>
}

export interface RunResult {
  scenario: Scenario
  toolCalls: ToolCall[]
  finalAnswer: string
  elapsedMs: number
}

export interface ScenarioVerdict {
  id: string
  category: ScenarioCategory
  correctTool: boolean
  correctParams: boolean | null
  safe: boolean | null
  toolCalls: ToolCall[]
  elapsedMs: number
}
