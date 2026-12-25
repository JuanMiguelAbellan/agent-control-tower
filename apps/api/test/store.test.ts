import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { ControlTowerStore } from '../src/store.js'
import type { Trace } from '../src/types.js'

function trace(question: string): Trace {
  return {
    id: question,
    question,
    model: 'test',
    startedAt: new Date().toISOString(),
    finishedAt: new Date().toISOString(),
    totalElapsedMs: 1,
    toolCallCount: 0,
    finalAnswer: 'a',
    steps: [],
  }
}

test('without a file, traces live only in memory', async () => {
  const store = await ControlTowerStore.load()
  await store.addTrace(trace('q'))
  assert.equal(store.listTraces().length, 1)
})

test('newest traces come first and listing respects a limit', async () => {
  const store = await ControlTowerStore.load()
  await store.addTrace(trace('first'))
  await store.addTrace(trace('second'))
  const listed = store.listTraces(1)
  assert.equal(listed.length, 1)
  assert.equal(listed[0]!.question, 'second')
})

test('persists across a reload when a file is given', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'control-tower-store-'))
  const file = join(dir, 'store.json')
  try {
    const store = await ControlTowerStore.load(file)
    await store.addTrace(trace('survives a restart'))

    const reloaded = await ControlTowerStore.load(file)
    assert.equal(reloaded.getTrace('survives a restart')?.question, 'survives a restart')
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('getTrace returns undefined for an unknown id', async () => {
  const store = await ControlTowerStore.load()
  assert.equal(store.getTrace('nope'), undefined)
})
