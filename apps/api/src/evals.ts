import { randomUUID } from 'node:crypto'
import { dirname, join } from 'node:path'
import { createRequire } from 'node:module'
import type { ChatClient, Tool } from 'react-agent-loop'
import { loadScenarios, runAll, score, summarize, type Scenario, type ScenarioVerdict } from 'agent-quality'
import type { EvalRun } from './types.js'

const require = createRequire(import.meta.url)

function datasetPath(): string {
  const pkgJsonPath = require.resolve('agent-quality/package.json')
  return join(dirname(pkgJsonPath), 'dataset', 'scenarios.jsonl')
}

export interface RunEvalsOptions {
  model: string
  tools: Tool[]
  client: ChatClient
  onScenario?: (scenario: Scenario) => void
}

export async function runEvals(options: RunEvalsOptions): Promise<EvalRun> {
  const { model, tools, client, onScenario } = options
  const startedAt = new Date()

  const scenarios = await loadScenarios(datasetPath())
  const results = await runAll(scenarios, tools, client, onScenario)
  const verdicts: ScenarioVerdict[] = results.map(score)
  const summary = summarize(verdicts)

  const finishedAt = new Date()
  return {
    id: randomUUID(),
    model,
    startedAt: startedAt.toISOString(),
    finishedAt: finishedAt.toISOString(),
    summary: summary as unknown as Record<string, unknown>,
    verdicts: verdicts as unknown as Record<string, unknown>[],
  }
}
