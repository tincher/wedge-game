import { describe, it, expect, vi, beforeEach } from 'vitest'

const createModelMock = vi.fn()
const vosk = vi.hoisted(() => ({ loads: 0 }))

vi.mock('vosk-browser', () => {
  vosk.loads += 1
  return {
    createModel: (...args) => createModelMock(...args),
  }
})

// Mock fetch for model file preloading.
const fetchMock = vi.fn()
vi.stubGlobal('fetch', (...args) => fetchMock(...args))

// Re-import after mocking so the module uses the mocks.
const { loadAsrModel, transcribe, createStreamingRecognizer, getAsrStatus, resetAsrForTests, DEFAULT_MODEL, ASR_MODELS, MODEL_LOAD_FAILED_MESSAGE } = await import('./asr.js')

function makeFakeRecognizer(resultText = 'dreiundsiebzig') {
  const listeners = { result: [], error: [], partialresult: [] }
  const recognizer = {
    id: 'fake-recognizer',
    _listeners: listeners,
    addEventListener(event, cb) {
      listeners[event]?.push(cb)
    },
    removeEventListener(event, cb) {
      listeners[event] = (listeners[event] ?? []).filter((l) => l !== cb)
    },
    acceptWaveform: vi.fn(() => {
      throw new Error('acceptWaveform must not be used: it calls getChannelData (broken on iOS)')
    }),
    acceptWaveformFloat: vi.fn(),
    retrieveFinalResult() {
      // Simulate async result delivery as a CustomEvent-like object (detail).
      queueMicrotask(() => {
        listeners.result.forEach((cb) => cb({ detail: { event: 'result', result: { text: resultText } } }))
      })
    },
    remove: vi.fn(),
    _emitError(error) {
      listeners.error.forEach((cb) => cb({ detail: { event: 'error', error } }))
    },
    _emitPartialResult(partial) {
      // Real wire shape: the Vosk worker emits `event: "partialresult"` (the
      // recognizer's DOM event name), not "partial".
      listeners.partialresult.forEach((cb) => cb({ detail: { event: 'partialresult', result: { partial } } }))
    },
    _emitResult(text) {
      listeners.result.forEach((cb) => cb({ detail: { event: 'result', result: { text } } }))
    },
  }
  return recognizer
}

/**
 * Mocks fetch for the model archive preload: returns a small readable stream
 * with a content-length header so the progress callback gets real values.
 */
function mockModelArchiveFetch(totalBytes = 6 * 1024 * 1024) {
  const chunk = new Uint8Array(1024 * 1024)
  let sent = 0
  fetchMock.mockResolvedValue({
    ok: true,
    headers: { get: (name) => (name.toLowerCase() === 'content-length' ? String(totalBytes) : null) },
    body: {
      getReader: () => ({
        read: () => {
          if (sent >= totalBytes) return Promise.resolve({ done: true, value: undefined })
          sent += chunk.length
          return Promise.resolve({ done: false, value: chunk })
        },
      }),
    },
    arrayBuffer: () => Promise.resolve(new ArrayBuffer(8)),
  })
}

function mockSuccessfulModelLoad(recognizer) {
  createModelMock.mockResolvedValue({
    KaldiRecognizer: vi.fn(() => recognizer),
  })
  mockModelArchiveFetch()
}

describe('asr (vosk)', () => {
  beforeEach(() => {
    createModelMock.mockReset()
    fetchMock.mockReset()
    resetAsrForTests()
  })

  it('does not import the vosk bundle until a model is loaded', async () => {
    // The module itself was imported at the top of this file.
    expect(vosk.loads).toBe(0)

    mockSuccessfulModelLoad(makeFakeRecognizer())
    await loadAsrModel(DEFAULT_MODEL)
    expect(vosk.loads).toBe(1)

    // A second load reuses the memoised import.
    await loadAsrModel(DEFAULT_MODEL)
    expect(vosk.loads).toBe(1)
  })

  it('loads the default model and reports ready status', async () => {
    const recognizer = makeFakeRecognizer()
    mockSuccessfulModelLoad(recognizer)

    const progressValues = []
    const result = await loadAsrModel(DEFAULT_MODEL, (p) => progressValues.push(p))

    expect(result.success).toBe(true)
    expect(result.model).toBe(DEFAULT_MODEL)
    expect(getAsrStatus().state).toBe('ready')
    expect(getAsrStatus().model).toBe(DEFAULT_MODEL)
    expect(getAsrStatus().progress).toBe(1)
    expect(createModelMock).toHaveBeenCalledTimes(1)
    expect(createModelMock.mock.calls[0][0]).toContain(ASR_MODELS[DEFAULT_MODEL])
    // Progress callback went from 0 towards 1.
    expect(progressValues.length).toBeGreaterThan(0)
    expect(progressValues[progressValues.length - 1]).toBe(1)
  })

  it('passes the number grammar to the recognizer', async () => {
    const recognizer = makeFakeRecognizer()
    let grammarArg = null
    createModelMock.mockResolvedValue({
      KaldiRecognizer: vi.fn((sampleRate, grammar) => {
        grammarArg = grammar
        return recognizer
      }),
    })
    mockModelArchiveFetch()

    await loadAsrModel(DEFAULT_MODEL)

    const grammar = JSON.parse(grammarArg)
    expect(Array.isArray(grammar)).toBe(true)
    expect(grammar).toHaveLength(451)
    expect(grammar).toContain('[unk]')
    expect(grammar).toContain('zweihundertfünfzig')
    expect(grammar).toContain('vierhundertfünfzig')
  })

  it('reuses an already loaded model', async () => {
    const recognizer = makeFakeRecognizer()
    mockSuccessfulModelLoad(recognizer)

    await loadAsrModel(DEFAULT_MODEL)
    expect(createModelMock).toHaveBeenCalledTimes(1)

    const second = await loadAsrModel(DEFAULT_MODEL)
    expect(second.success).toBe(true)
    expect(createModelMock).toHaveBeenCalledTimes(1)
  })

  it('reports progress 0→1 via mocked fetch', async () => {
    const recognizer = makeFakeRecognizer()
    mockSuccessfulModelLoad(recognizer)

    const progressValues = []
    await loadAsrModel(DEFAULT_MODEL, (p) => progressValues.push(p))

    expect(progressValues[0]).toBeGreaterThan(0)
    expect(progressValues[0]).toBeLessThan(1)
    expect(progressValues[progressValues.length - 1]).toBe(1)
    expect(getAsrStatus().state).toBe('ready')
  })

  it('reports errors and exposes them in status', async () => {
    createModelMock.mockRejectedValue(new Error('model failed'))
    mockModelArchiveFetch()

    const result = await loadAsrModel('vosk')

    expect(result.success).toBe(false)
    expect(result.error).toBe('model failed')
    expect(getAsrStatus().state).toBe('error')
  })

  it('reports fetch errors during model preload', async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 404 })

    const result = await loadAsrModel(DEFAULT_MODEL)

    expect(result.success).toBe(false)
    expect(getAsrStatus().state).toBe('error')
    expect(result.error).toContain('404')
  })

  it('fails a model init that never settles instead of hanging forever', async () => {
    // A recognizer worker that cannot start (e.g. blocked by the document CSP)
    // never posts 'load'. vosk-browser ignores 'error', so createModel() never
    // settles – the bounded wait must surface that as an error.
    createModelMock.mockReturnValue(new Promise(() => {}))
    mockModelArchiveFetch()

    const result = await loadAsrModel(DEFAULT_MODEL, undefined, { timeoutMs: 5 })

    expect(result.success).toBe(false)
    expect(getAsrStatus().state).toBe('error')
    expect(result.error).toBe(MODEL_LOAD_FAILED_MESSAGE)
  })

  it('surfaces the model init failure as an actionable message, not a stack trace', async () => {
    createModelMock.mockReturnValue(new Promise(() => {}))
    mockModelArchiveFetch()

    const result = await loadAsrModel(DEFAULT_MODEL, undefined, { timeoutMs: 5 })

    // Names what happened, what the user can do, and that manual entry stays.
    expect(result.error).toContain('speech model did not start')
    expect(result.error).toContain('Reload')
    expect(result.error).toContain('number pad')
    expect(result.error).not.toMatch(/EvalError|unsafe-eval|Content Security|\bat \w+[.(]/)
    expect(getAsrStatus().error).toBe(result.error)
  })

  it('preloads the model archive zip via fetch before createModel', async () => {
    const recognizer = makeFakeRecognizer()
    mockSuccessfulModelLoad(recognizer)

    await loadAsrModel(DEFAULT_MODEL)

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(String(fetchMock.mock.calls[0][0])).toContain('.zip')
    expect(createModelMock.mock.calls[0][0]).toContain('.zip')
  })

  it('transcribes audio using the loaded recognizer via acceptWaveformFloat', async () => {
    const recognizer = makeFakeRecognizer('dreiundsiebzig')
    mockSuccessfulModelLoad(recognizer)

    await loadAsrModel(DEFAULT_MODEL)
    const input = new Float32Array(16000).fill(0.1)
    const text = await transcribe(input, 16000)

    expect(text).toBe('dreiundsiebzig')
    // Must use acceptWaveformFloat (raw Float32), never acceptWaveform
    // (which calls getChannelData and is broken on some iOS AudioBuffers).
    expect(recognizer.acceptWaveformFloat).toHaveBeenCalledTimes(1)
    expect(recognizer.acceptWaveform).not.toHaveBeenCalled()
    const [data, rate] = recognizer.acceptWaveformFloat.mock.calls[0]
    expect(data).toBeInstanceOf(Float32Array)
    expect(data.length).toBe(16000)
    expect(rate).toBe(16000)
  })

  it('accepts an AudioBuffer-like object via duck-typed getChannelData', async () => {
    const recognizer = makeFakeRecognizer('hundertfünf')
    mockSuccessfulModelLoad(recognizer)

    await loadAsrModel(DEFAULT_MODEL)
    // Float32Array subclass check must not be required – plain object with
    // getChannelData works (iOS realm quirk).
    const audioBufferLike = {
      getChannelData: (ch) => {
        expect(ch).toBe(0)
        return new Float32Array(8000).fill(0.1)
      },
    }
    const text = await transcribe(audioBufferLike, 16000)

    expect(text).toBe('hundertfünf')
    const [data] = recognizer.acceptWaveformFloat.mock.calls[0]
    expect(data).toBeInstanceOf(Float32Array)
    expect(data.length).toBe(8000)
  })

  it('rejects invalid audio data without getChannelData', async () => {
    const recognizer = makeFakeRecognizer()
    mockSuccessfulModelLoad(recognizer)

    await loadAsrModel(DEFAULT_MODEL)
    await expect(transcribe({ foo: 'bar' }, 16000)).rejects.toThrow('Invalid audio data')
  })

  it('rejects when the recognizer reports an error', async () => {
    const recognizer = makeFakeRecognizer()
    mockSuccessfulModelLoad(recognizer)

    await loadAsrModel(DEFAULT_MODEL)
    // Override retrieveFinalResult to emit an error instead.
    recognizer.retrieveFinalResult = function () {
      queueMicrotask(() => recognizer._emitError('vosk failure'))
    }

    await expect(transcribe(new Float32Array(16000), 16000)).rejects.toThrow('vosk failure')
  })

  it('creates a streaming recognizer that emits partial and final results', async () => {
    const baseRecognizer = makeFakeRecognizer('dreiundsiebzig')
    const streamingRecognizer = makeFakeRecognizer('fünfundachtzig')
    let created = 0
    createModelMock.mockResolvedValue({
      KaldiRecognizer: vi.fn(() => {
        created += 1
        return created === 1 ? baseRecognizer : streamingRecognizer
      }),
    })
    mockModelArchiveFetch()

    await loadAsrModel(DEFAULT_MODEL)

    const onPartial = vi.fn()
    const onResult = vi.fn()
    const onError = vi.fn()

    const recognizer = createStreamingRecognizer()
    recognizer.on('partialresult', onPartial).on('result', onResult).on('error', onError)

    recognizer.acceptChunk({ audioData: new Float32Array(8000).fill(0.1), sampleRate: 16000 })

    // Emit a partial result event.
    queueMicrotask(() => streamingRecognizer._emitPartialResult('dreiund'))

    await vi.waitFor(() => expect(onPartial).toHaveBeenCalledTimes(1))
    expect(onPartial.mock.calls[0][0]).toMatchObject({ event: 'partialresult', result: { partial: 'dreiund' } })

    // Emit a final result event.
    queueMicrotask(() => streamingRecognizer._emitResult('fünfundachtzig'))

    await vi.waitFor(() => expect(onResult).toHaveBeenCalledTimes(1))
    expect(onResult.mock.calls[0][0]).toMatchObject({ event: 'result', result: { text: 'fünfundachtzig' } })

    expect(onError).not.toHaveBeenCalled()

    recognizer.close()
  })

  it('does not forward the legacy "partial" event name', async () => {
    const baseRecognizer = makeFakeRecognizer('dreiundsiebzig')
    const streamingRecognizer = makeFakeRecognizer('fünfundachtzig')
    let created = 0
    createModelMock.mockResolvedValue({
      KaldiRecognizer: vi.fn(() => {
        created += 1
        return created === 1 ? baseRecognizer : streamingRecognizer
      }),
    })
    mockModelArchiveFetch()

    await loadAsrModel(DEFAULT_MODEL)

    const onPartial = vi.fn()
    const recognizer = createStreamingRecognizer()
    recognizer.on('partialresult', onPartial)

    // The wrong shape that shipped before: the listener must stay silent.
    streamingRecognizer._listeners.partialresult.forEach((cb) =>
      cb({ detail: { event: 'partial', result: { partial: 'dreiund' } } })
    )
    expect(onPartial).not.toHaveBeenCalled()

    streamingRecognizer._emitPartialResult('dreiundsiebzig')
    expect(onPartial).toHaveBeenCalledTimes(1)

    recognizer.close()
  })
})
