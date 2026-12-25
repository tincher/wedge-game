import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const streamingCallbacks = []
let streamingActive = false

vi.mock('./recorder.js', () => ({
  startRecording: vi.fn(),
  stopRecording: vi.fn(),
  startStreamingRecording: vi.fn(({ onChunk, onError }) => {
    streamingActive = true
    streamingCallbacks.push({ onChunk, onError })
    return Promise.resolve(true)
  }),
  stopStreamingRecording: vi.fn(() => {
    streamingActive = false
  }),
  isStreaming: vi.fn(() => streamingActive),
}))

let continuousCaptureActive = false

const recognizerListeners = { partialresult: [], result: [], error: [] }
const fakeRecognizer = {
  on(event, cb) {
    recognizerListeners[event]?.push(cb)
    return this
  },
  off(event, cb) {
    recognizerListeners[event] = (recognizerListeners[event] ?? []).filter((l) => l !== cb)
    return this
  },
  acceptChunk: vi.fn(),
  close: vi.fn(),
}

function emitPartialResult(transcript) {
  recognizerListeners.partialresult.forEach((cb) => cb({ result: { partial: transcript } }))
}

function emitResult(transcript) {
  recognizerListeners.result.forEach((cb) => cb({ result: { text: transcript } }))
}

function emitError(error) {
  recognizerListeners.error.forEach((cb) => cb({ error }))
}

vi.mock('./asr.js', () => ({
  loadAsrModel: vi.fn(() => Promise.resolve({ success: true })),
  transcribe: vi.fn(),
  createStreamingRecognizer: vi.fn(() => fakeRecognizer),
  getAsrStatus: vi.fn(() => ({ state: 'ready' })),
  resetAsrForTests: vi.fn(),
  DEFAULT_MODEL: 'vosk',
  ASR_MODELS: { vosk: 'vosk-model-small-de-0.15' },
}))

const {
  startContinuousVoiceCapture,
  stopContinuousVoiceCapture,
  isContinuousVoiceCaptureActive,
} = await import('./voiceInput.js')

describe('voiceInput continuous capture', () => {
  beforeEach(() => {
    streamingCallbacks.length = 0
    streamingActive = false
    continuousCaptureActive = false
    recognizerListeners.partialresult = []
    recognizerListeners.result = []
    recognizerListeners.error = []
    fakeRecognizer.acceptChunk.mockClear()
    fakeRecognizer.close.mockClear()

    Object.defineProperty(globalThis, 'navigator', {
      value: { mediaDevices: { getUserMedia: vi.fn() } },
      configurable: true,
      writable: true,
    })
  })

  afterEach(() => {
    stopContinuousVoiceCapture()
    Object.defineProperty(globalThis, 'navigator', {
      value: undefined,
      configurable: true,
      writable: true,
    })
  })

  it('wires streaming recorder to streaming ASR and emits results', async () => {
    const onPartialResult = vi.fn()
    const onResult = vi.fn()
    const onError = vi.fn()

    startContinuousVoiceCapture({
      rangeMin: 1,
      rangeMax: 450,
      onPartialResult,
      onResult,
      onError,
    })

    await vi.waitFor(() => expect(streamingCallbacks.length).toBe(1))

    const chunk = { audioData: new Float32Array(8000).fill(0.1), sampleRate: 16000 }
    streamingCallbacks[0].onChunk(chunk)

    expect(fakeRecognizer.acceptChunk).toHaveBeenCalledTimes(1)
    expect(fakeRecognizer.acceptChunk).toHaveBeenCalledWith(chunk)

    emitPartialResult('dreiund')
    expect(onPartialResult).toHaveBeenCalledWith({ transcript: 'dreiund' })

    emitResult('dreiundsiebzig')
    expect(onResult).toHaveBeenCalledWith({ value: 73, transcript: 'dreiundsiebzig' })
    expect(onError).not.toHaveBeenCalled()
  })

  it('parses in the language of the selected model', async () => {
    const onResult = vi.fn()

    startContinuousVoiceCapture({
      rangeMin: 1,
      rangeMax: 450,
      modelKey: 'vosk-model-small-en-us-0.15',
      lang: 'en',
      onResult,
      onError: vi.fn(),
    })

    await vi.waitFor(() => expect(streamingCallbacks.length).toBe(1))

    emitResult('seventy three')
    expect(onResult).toHaveBeenCalledWith({ value: 73, transcript: 'seventy three' })
    expect(onResult).toHaveBeenCalledTimes(1)
  })

  it('accepts the upper boundary 450 and rejects 451/500', async () => {
    const onResult = vi.fn()
    const onError = vi.fn()

    startContinuousVoiceCapture({
      rangeMin: 1,
      rangeMax: 450,
      onResult,
      onError,
    })

    await vi.waitFor(() => expect(streamingCallbacks.length).toBe(1))

    emitResult('vierhundertfünfzig')
    expect(onResult).toHaveBeenCalledWith({ value: 450, transcript: 'vierhundertfünfzig' })

    emitResult('fünfhundert')
    expect(onResult).toHaveBeenCalledTimes(1)
    expect(onError).not.toHaveBeenCalled()
  })

  it('ignores implausible values', async () => {
    const onResult = vi.fn()

    startContinuousVoiceCapture({
      rangeMin: 60,
      rangeMax: 110,
      onResult,
      onError: vi.fn(),
    })

    await vi.waitFor(() => expect(streamingCallbacks.length).toBe(1))

    emitResult('fünfhundert')
    expect(onResult).not.toHaveBeenCalled()
  })

  it('stops cleanly and closes the recognizer', async () => {
    startContinuousVoiceCapture({
      rangeMin: 1,
      rangeMax: 450,
      onResult: vi.fn(),
      onError: vi.fn(),
    })

    await vi.waitFor(() => expect(streamingCallbacks.length).toBe(1))

    stopContinuousVoiceCapture()

    expect(fakeRecognizer.close).toHaveBeenCalled()
    expect(streamingActive).toBe(false)
  })

  it('reports active state while running and idle after stop', async () => {
    startContinuousVoiceCapture({
      rangeMin: 1,
      rangeMax: 450,
      onResult: vi.fn(),
      onError: vi.fn(),
    })

    await vi.waitFor(() => expect(streamingCallbacks.length).toBe(1))
    expect(isContinuousVoiceCaptureActive()).toBe(true)

    stopContinuousVoiceCapture()
    expect(isContinuousVoiceCaptureActive()).toBe(false)
  })

  it('claims listening only after the recorder actually started', async () => {
    const recorder = await import('./recorder.js')
    let finishStart
    recorder.startStreamingRecording.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finishStart = resolve
        })
    )
    const onListening = vi.fn()

    startContinuousVoiceCapture({
      rangeMin: 1,
      rangeMax: 450,
      onResult: vi.fn(),
      onError: vi.fn(),
      onListening,
    })

    await vi.waitFor(() => expect(finishStart).toBeTypeOf('function'))
    expect(onListening).not.toHaveBeenCalled()

    finishStart(true)
    await vi.waitFor(() => expect(onListening).toHaveBeenCalledTimes(1))
  })

  it('never claims listening when the recorder did not start', async () => {
    const recorder = await import('./recorder.js')
    recorder.startStreamingRecording.mockImplementationOnce(() => Promise.resolve(false))
    const onListening = vi.fn()

    startContinuousVoiceCapture({
      rangeMin: 1,
      rangeMax: 450,
      onResult: vi.fn(),
      onError: vi.fn(),
      onListening,
    })

    await vi.waitFor(() => expect(recorder.startStreamingRecording).toHaveBeenCalled())
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(onListening).not.toHaveBeenCalled()
  })

  it('restarts the recorder after an interruption and keeps listening', async () => {
    vi.useFakeTimers()
    try {
      const onResult = vi.fn()
      const onError = vi.fn()

      startContinuousVoiceCapture({ rangeMin: 1, rangeMax: 450, onResult, onError })
      await vi.waitFor(() => expect(streamingCallbacks.length).toBe(1))

      streamingCallbacks[0].onError(Object.assign(new Error('interrupted'), { code: 'recording-interrupted' }))
      expect(onError).not.toHaveBeenCalled()
      expect(isContinuousVoiceCaptureActive()).toBe(true)

      await vi.advanceTimersByTimeAsync(400)
      expect(streamingCallbacks.length).toBe(2)

      // The restarted stream still feeds the recognizer and emits results.
      streamingCallbacks[1].onChunk({ audioData: new Float32Array(8000), sampleRate: 16000 })
      expect(fakeRecognizer.acceptChunk).toHaveBeenCalled()
      emitResult('dreiundsiebzig')
      expect(onResult).toHaveBeenCalledWith({ value: 73, transcript: 'dreiundsiebzig' })
      expect(onError).not.toHaveBeenCalled()
    } finally {
      vi.useRealTimers()
    }
  })

  it('gives up after repeated interruptions and reports an error', async () => {
    vi.useFakeTimers()
    try {
      const onError = vi.fn()
      startContinuousVoiceCapture({ rangeMin: 1, rangeMax: 450, onResult: vi.fn(), onError })
      await vi.waitFor(() => expect(streamingCallbacks.length).toBe(1))

      for (let i = 0; i < 4; i++) {
        const callbacks = streamingCallbacks[streamingCallbacks.length - 1]
        callbacks.onError(Object.assign(new Error('interrupted'), { code: 'recording-interrupted' }))
        await vi.advanceTimersByTimeAsync(450)
      }

      expect(onError).toHaveBeenCalledTimes(1)
      expect(isContinuousVoiceCaptureActive()).toBe(false)
    } finally {
      vi.useRealTimers()
    }
  })
})
