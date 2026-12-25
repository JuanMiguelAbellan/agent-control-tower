import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import ChatPanel from '../src/components/ChatPanel'

function sseResponse(chunks: string[]): Response {
  const encoder = new TextEncoder()
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk))
      controller.close()
    },
  })
  return new Response(stream)
}

describe('ChatPanel', () => {
  it('sends the typed message and renders each streamed step as it arrives', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        sseResponse([
          'event: step\ndata: {"type":"tool_call","tool":"list_tasks","params":{}}\n\n',
          'event: step\ndata: {"type":"tool_result","tool":"list_tasks","result":"no tasks","elapsedMs":12}\n\n',
          'event: step\ndata: {"type":"final_answer","text":"You have no tasks."}\n\n',
          'event: done\ndata: {"traceId":"t1"}\n\n',
        ]),
      ),
    )

    const onTraceRecorded = vi.fn()
    render(<ChatPanel apiBase="http://x" model="qwen2.5:3b" ollamaHost="http://localhost:11434" onTraceRecorded={onTraceRecorded} />)

    fireEvent.change(screen.getByPlaceholderText(/search the docs/i), { target: { value: 'what tasks do I have?' } })
    fireEvent.click(screen.getByText('Send'))

    await waitFor(() => expect(screen.getByText('You have no tasks.')).toBeInTheDocument())
    expect(screen.getByText('→ list_tasks')).toBeInTheDocument()
    expect(onTraceRecorded).toHaveBeenCalledTimes(1)

    const [, options] = (fetch as unknown as ReturnType<typeof vi.fn>).mock.calls[0]
    expect(JSON.parse(options.body)).toEqual({ message: 'what tasks do I have?', model: 'qwen2.5:3b', ollamaHost: 'http://localhost:11434' })
  })

  it('shows the error message from an "error" event instead of the steps', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(sseResponse(['event: error\ndata: {"message":"Ollama is not reachable"}\n\n'])))

    render(<ChatPanel apiBase="http://x" model="m" ollamaHost="http://h" onTraceRecorded={() => {}} />)
    fireEvent.change(screen.getByPlaceholderText(/search the docs/i), { target: { value: 'hi' } })
    fireEvent.click(screen.getByText('Send'))

    await waitFor(() => expect(screen.getByText('Ollama is not reachable')).toBeInTheDocument())
  })
})
