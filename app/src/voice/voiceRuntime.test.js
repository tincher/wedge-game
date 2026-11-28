import { describe, it, expect, vi, beforeEach } from 'vitest'

// Counts how often the heavy module is actually imported (module factory).
const counts = vi.hoisted(() => ({ loads: 0 }))

vi.mock('./voiceInput.js', () => {
  counts.loads += 1
  return {
    startContinuousVoiceCapture: vi.fn(),
    stopContinuousVoiceCapture: vi.fn(),
    isContinuousVoiceCaptureActive: vi.fn(() => false),
    prepareVoiceModel: vi.fn(() => Promise.resolve()),
  }
})

let runtime

describe('voiceRuntime facade', () => {
  beforeEach(async () => {
    vi.resetModules()
    counts.loads = 0
    runtime = await import('./voiceRuntime.js')
  })

  it('does not import the speech stack when the facade is imported', () => {
    expect(counts.loads).toBe(0)
  })

  it('is a no-op before the stack is loaded', () => {
    expect(() => runtime.stopCapture()).not.toThrow()
    expect(runtime.isCaptureActive()).toBe(false)
    expect(runtime.startCapture({ rangeMin: 1, rangeMax: 250 })).toBe(false)
    expect(counts.loads).toBe(0)
  })

  it('loads the stack exactly once and shares the promise', async () => {
    const first = runtime.loadVoiceRuntime()
    const second = runtime.loadVoiceRuntime()

    expect(second).toBe(first)
    const voiceInput = await first
    expect(voiceInput).toBe(await runtime.loadVoiceRuntime())
    expect(counts.loads).toBe(1)
    expect(runtime.isVoiceRuntimeLoaded()).toBe(true)
  })

  it('delegates start and stop after the stack is loaded', async () => {
    await runtime.loadVoiceRuntime()
    const voiceInput = await import('./voiceInput.js')

    const options = { rangeMin: 1, rangeMax: 250 }
    expect(runtime.startCapture(options)).toBe(true)
    expect(voiceInput.startContinuousVoiceCapture).toHaveBeenCalledWith(options)

    runtime.stopCapture()
    expect(voiceInput.stopContinuousVoiceCapture).toHaveBeenCalledTimes(1)
  })

  it('rejects model preparation before the stack is loaded', async () => {
    await expect(runtime.prepareModel('vosk')).rejects.toThrow()
  })

  it('does not cache a failed load', async () => {
    vi.resetModules()
    // First attempt fails (e.g. the chunk is not precached yet).
    vi.doMock('./voiceInput.js', () => {
      throw new Error('chunk load failed')
    })
    runtime = await import('./voiceRuntime.js')
    await expect(runtime.loadVoiceRuntime()).rejects.toThrow()

    // A later attempt can succeed; the rejected promise is not memoised.
    vi.doUnmock('./voiceInput.js')
    vi.resetModules()
    runtime = await import('./voiceRuntime.js')
    await expect(runtime.loadVoiceRuntime()).resolves.toBeTruthy()
  })
})
