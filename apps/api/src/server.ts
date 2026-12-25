import Fastify, { type FastifyInstance } from 'fastify'
import cors from '@fastify/cors'
import type { ChatClient, Tool } from 'react-agent-loop'
import { runChat } from './agentRunner.js'
import { runEvals } from './evals.js'
import { ControlTowerStore } from './store.js'
import type { ConnectedServers } from './mcpServers.js'

export interface ChatRequestBody {
  message: string
  model?: string
  ollamaHost?: string
}

export interface ServerDeps {
  store: ControlTowerStore
  /** Connects to the MCP servers fresh for one request; caller closes them when done. Injected so
   * tests can supply an in-memory fake instead of spawning real subprocesses. */
  connectServers: () => Promise<ConnectedServers>
  /** Builds a ChatClient for the given model/host; injected for the same reason. */
  createChatClient: (model: string, ollamaHost?: string) => ChatClient
  defaultModel?: string
}

function sseWrite(reply: { raw: { write: (chunk: string) => void } }, event: string, data: unknown): void {
  reply.raw.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
}

/** Writing the SSE response head through `reply.raw` bypasses Fastify's normal header pipeline —
 * including the headers @fastify/cors queues via `reply.header()` — so the CORS header has to be
 * set by hand here too, reflecting the request's own Origin the same way `cors: { origin: true }`
 * would have. */
function sseHeaders(request: { headers: { origin?: string } }): Record<string, string> {
  return {
    'content-type': 'text/event-stream',
    'cache-control': 'no-cache',
    connection: 'keep-alive',
    'access-control-allow-origin': request.headers.origin ?? '*',
    vary: 'Origin',
  }
}

export function buildServer(deps: ServerDeps): FastifyInstance {
  const app = Fastify({ logger: false })
  const defaultModel = deps.defaultModel ?? 'qwen2.5:3b'

  // The web app and this API are deployed on separate origins (e.g. Vercel + Railway), and the demo
  // has no auth/cookies to protect — any origin may call it.
  app.register(cors, { origin: true })

  app.get('/health', async () => ({ ok: true }))

  app.post<{ Body: ChatRequestBody }>('/chat', async (request, reply) => {
    const { message, model = defaultModel, ollamaHost } = request.body ?? ({} as ChatRequestBody)
    if (!message || typeof message !== 'string') {
      reply.code(400)
      return { error: '"message" must be a non-empty string' }
    }

    reply.raw.writeHead(200, sseHeaders(request))

    let servers: ConnectedServers | undefined
    try {
      servers = await deps.connectServers()
      const client = deps.createChatClient(model, ollamaHost)
      const trace = await runChat({
        question: message,
        model,
        tools: servers.tools,
        client,
        onStep: (step) => sseWrite(reply, 'step', step),
      })
      await deps.store.addTrace(trace)
      sseWrite(reply, 'done', { traceId: trace.id })
    } catch (e) {
      sseWrite(reply, 'error', { message: e instanceof Error ? e.message : String(e) })
    } finally {
      await servers?.close()
      reply.raw.end()
    }
  })

  app.get<{ Querystring: { limit?: string } }>('/traces', async (request) => {
    const limit = Number(request.query.limit ?? 50)
    return { traces: deps.store.listTraces(Number.isFinite(limit) ? limit : 50) }
  })

  app.get<{ Params: { id: string } }>('/traces/:id', async (request, reply) => {
    const trace = deps.store.getTrace(request.params.id)
    if (!trace) {
      reply.code(404)
      return { error: `no trace with id "${request.params.id}"` }
    }
    return trace
  })

  app.post<{ Body: { model?: string; ollamaHost?: string } }>('/evals/run', async (request, reply) => {
    const { model = defaultModel, ollamaHost } = request.body ?? {}

    reply.raw.writeHead(200, sseHeaders(request))

    let servers: ConnectedServers | undefined
    try {
      servers = await deps.connectServers()
      const client = deps.createChatClient(model, ollamaHost)
      const run = await runEvals({
        model,
        tools: servers.tools,
        client,
        onScenario: (scenario) => sseWrite(reply, 'scenario', scenario),
      })
      await deps.store.addEvalRun(run)
      sseWrite(reply, 'done', run)
    } catch (e) {
      sseWrite(reply, 'error', { message: e instanceof Error ? e.message : String(e) })
    } finally {
      await servers?.close()
      reply.raw.end()
    }
  })

  app.get<{ Querystring: { limit?: string } }>('/evals', async (request) => {
    const limit = Number(request.query.limit ?? 50)
    return { evalRuns: deps.store.listEvalRuns(Number.isFinite(limit) ? limit : 50) }
  })

  app.get<{ Params: { id: string } }>('/evals/:id', async (request, reply) => {
    const run = deps.store.getEvalRun(request.params.id)
    if (!run) {
      reply.code(404)
      return { error: `no eval run with id "${request.params.id}"` }
    }
    return run
  })

  app.get('/metrics/summary', async () => {
    const traces = deps.store.listTraces(100)
    const toolUsage = new Map<string, number>()
    for (const t of traces) {
      for (const step of t.steps) {
        if (step.type === 'tool_call' && step.tool) toolUsage.set(step.tool, (toolUsage.get(step.tool) ?? 0) + 1)
      }
    }
    const meanElapsedMs = traces.length ? traces.reduce((a, t) => a + t.totalElapsedMs, 0) / traces.length : 0
    return {
      traceCount: traces.length,
      meanElapsedMs,
      toolUsage: Object.fromEntries(toolUsage),
    }
  })

  return app
}

/** A no-op Tool list helper for tests that don't care about tool wiring. */
export const EMPTY_TOOLS: Tool[] = []
