# control-tower-web

The dashboard for [control-tower-api](../api): chat with the agent and watch its trace unfold live,
browse past runs, see tool-usage metrics, and track agent-quality's scores over time.

## Panels

- **Chat** — send a message, see each step as it streams in (tool call → result/error → final
  answer), over the API's SSE endpoint. Configurable API URL, Ollama host and model at the top — all
  three point at `localhost` by default, since inference is your own local Ollama, never a hosted one.
- **Recent runs** — every past trace, click one to see its full step-by-step history.
- **Metrics** — run count, mean latency, and a tool-usage breakdown across the last 100 runs.
- **Agent quality over time** — a line chart of agent-quality's tool-selection accuracy and safety rate
  across every eval run so far, plus a button to run the scenarios again right now.

## Running it

```bash
npm install
npm run typecheck
npm test        # 6 tests: the SSE-parsing client (fetch doesn't give you EventSource for POST bodies,
                 # so this is hand-rolled) and the chat panel's streaming behaviour, with fetch mocked
npm run dev      # expects control-tower-api on VITE_API_URL (default http://localhost:3000)
npm run build
```

## Design notes

- **No `EventSource`.** The browser's native one only does GET; both `/chat` and `/evals/run` need a
  JSON body (the message, the model, the Ollama host), so `src/api.ts` reads the response body as a
  stream and parses `event:`/`data:` frames by hand — tested against a response split across multiple
  network chunks, including one that splits a frame mid-field.
- **The chat and eval panels share nothing but the SSE parser.** Each owns its own request and state;
  there's no central store, because there's no state here worth sharing between them beyond "a new
  trace/eval run was recorded", which is just a counter bump that triggers a refetch.

## Stack

TypeScript, React 19, Vite, Vitest + Testing Library, no UI framework or CSS library — plain CSS with
custom properties, same as the rest of this portfolio's front ends.
