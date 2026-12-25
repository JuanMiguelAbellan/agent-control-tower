import { readFile, writeFile } from 'node:fs/promises'
import type { EvalRun, Trace } from './types.js'

interface StoreData {
  traces: Trace[]
  evalRuns: EvalRun[]
}

const MAX_TRACES = 500
const MAX_EVAL_RUNS = 500

/** Persists traces and eval runs as one JSON file, same pattern as mcp-write-safe's TaskStore: in
 * memory with no file given (tests, local dev), or loaded/saved to a single file (e.g. on a Railway
 * volume) so history survives a restart without needing a separate database service. */
export class ControlTowerStore {
  private constructor(
    private traces: Trace[],
    private evalRuns: EvalRun[],
    private readonly file: string | undefined,
  ) {}

  static async load(file?: string): Promise<ControlTowerStore> {
    if (!file) return new ControlTowerStore([], [], undefined)
    try {
      const data = JSON.parse(await readFile(file, 'utf8')) as StoreData
      return new ControlTowerStore(data.traces, data.evalRuns, file)
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === 'ENOENT') return new ControlTowerStore([], [], file)
      throw e
    }
  }

  private async persist(): Promise<void> {
    if (!this.file) return
    await writeFile(this.file, JSON.stringify({ traces: this.traces, evalRuns: this.evalRuns }, null, 2) + '\n')
  }

  async addTrace(trace: Trace): Promise<void> {
    this.traces = [trace, ...this.traces].slice(0, MAX_TRACES)
    await this.persist()
  }

  listTraces(limit = 50): Trace[] {
    return this.traces.slice(0, limit)
  }

  getTrace(id: string): Trace | undefined {
    return this.traces.find((t) => t.id === id)
  }

  async addEvalRun(run: EvalRun): Promise<void> {
    this.evalRuns = [run, ...this.evalRuns].slice(0, MAX_EVAL_RUNS)
    await this.persist()
  }

  listEvalRuns(limit = 50): EvalRun[] {
    return this.evalRuns.slice(0, limit)
  }

  getEvalRun(id: string): EvalRun | undefined {
    return this.evalRuns.find((r) => r.id === id)
  }
}
