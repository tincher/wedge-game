import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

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
const {
  loadAsrModel, transcribe, createStreamingRecognizer, getAsrStatus, resetAsrForTests,
  downloadVoiceModel, deleteVoiceModel, isVoiceModelCached, MODEL_CACHE_NAME,
} = await import('./asr.js')

const DE_KEY = 'vosk-model-small-de-0.15'
const EN_KEY = 'vosk-model-small-en-us-0.15'
const DE_URL = '/models/vosk-model-small-de-0.15.zip'
const EN_URL = '/models/vosk-model-small-en-us-0.15.zip'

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
      listeners.partialresult.forEach((cb) => cb({ detail: { event: 'partial', result: { partial } } }))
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
    clone() {
      return this
    },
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
    await loadAsrModel(DE_KEY)
    expect(vosk.loads).toBe(1)

    // A second load reuses the memoised import.
    await loadAsrModel(DE_KEY)
    expect(vosk.loads).toBe(1)
  })

  it('loads the default model and reports ready status', async () => {
    const recognizer = makeFakeRecognizer()
    mockSuccessfulModelLoad(recognizer)

    const progressValues = []
    const result = await loadAsrModel(DE_KEY, (p) => progressValues.push(p))

    expect(result.success).toBe(true)
    expect(result.model).toBe(DE_KEY)
    expect(getAsrStatus().state).toBe('ready')
    expect(getAsrStatus().model).toBe(DE_KEY)
    expect(getAsrStatus().progress).toBe(1)
    expect(createModelMock).toHaveBeenCalledTimes(1)
    expect(createModelMock.mock.calls[0][0]).toContain('vosk-model-small-de-0.15')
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

    await loadAsrModel(DE_KEY)

    const grammar = JSON.parse(grammarArg)
    expect(Array.isArray(grammar)).toBe(true)
    expect(grammar).toHaveLength(251)
    expect(grammar).toContain('[unk]')
    expect(grammar).toContain('zweihundertfünfzig')
  })

  it('uses the English grammar for the English model', async () => {
    const recognizer = makeFakeRecognizer()
    let grammarArg = null
    createModelMock.mockResolvedValue({
      KaldiRecognizer: vi.fn((sampleRate, grammar) => {
        grammarArg = grammar
        return recognizer
      }),
    })
    mockModelArchiveFetch()

    const result = await loadAsrModel(EN_KEY)
    expect(result.success).toBe(true)
    expect(createModelMock.mock.calls[0][0]).toBe(EN_URL)

    const grammar = JSON.parse(grammarArg)
    expect(grammar).toContain('[unk]')
    expect(grammar).toContain('seventy three')
    expect(grammar).toContain('one hundred five')
    expect(grammar).toContain('two thirty')
    expect(grammar).not.toContain('dreiundsiebzig')
  })

  it('reuses an already loaded model', async () => {
    const recognizer = makeFakeRecognizer()
    mockSuccessfulModelLoad(recognizer)

    await loadAsrModel(DE_KEY)
    expect(createModelMock).toHaveBeenCalledTimes(1)

    const second = await loadAsrModel(DE_KEY)
    expect(second.success).toBe(true)
    expect(createModelMock).toHaveBeenCalledTimes(1)
  })

  it('reports progress 0→1 via mocked fetch', async () => {
    const recognizer = makeFakeRecognizer()
    mockSuccessfulModelLoad(recognizer)

    const progressValues = []
    await loadAsrModel(DE_KEY, (p) => progressValues.push(p))

    expect(progressValues[0]).toBeGreaterThan(0)
    expect(progressValues[0]).toBeLessThan(1)
    expect(progressValues[progressValues.length - 1]).toBe(1)
    expect(getAsrStatus().state).toBe('ready')
  })

  it('reports errors and exposes them in status', async () => {
    createModelMock.mockRejectedValue(new Error('model failed'))
    mockModelArchiveFetch()

    const result = await loadAsrModel(DE_KEY)

    expect(result.success).toBe(false)
    expect(result.error).toBe('model failed')
    expect(getAsrStatus().state).toBe('error')
  })

  it('reports fetch errors during model preload', async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 404 })

    const result = await loadAsrModel(DE_KEY)

    expect(result.success).toBe(false)
    expect(getAsrStatus().state).toBe('error')
    expect(result.error).toContain('404')
  })

  it('preloads the model archive zip via fetch before createModel', async () => {
    const recognizer = makeFakeRecognizer()
    mockSuccessfulModelLoad(recognizer)

    await loadAsrModel(DE_KEY)

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(String(fetchMock.mock.calls[0][0])).toBe(DE_URL)
    expect(createModelMock.mock.calls[0][0]).toBe(DE_URL)
  })

  it('transcribes audio using the loaded recognizer via acceptWaveformFloat', async () => {
    const recognizer = makeFakeRecognizer('dreiundsiebzig')
    mockSuccessfulModelLoad(recognizer)

    await loadAsrModel(DE_KEY)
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

    await loadAsrModel(DE_KEY)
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

    await loadAsrModel(DE_KEY)
    await expect(transcribe({ foo: 'bar' }, 16000)).rejects.toThrow('Invalid audio data')
  })

  it('rejects when the recognizer reports an error', async () => {
    const recognizer = makeFakeRecognizer()
    mockSuccessfulModelLoad(recognizer)

    await loadAsrModel(DE_KEY)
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

    await loadAsrModel(DE_KEY)

    const onPartial = vi.fn()
    const onResult = vi.fn()
    const onError = vi.fn()

    const recognizer = createStreamingRecognizer()
    recognizer.on('partialresult', onPartial).on('result', onResult).on('error', onError)

    recognizer.acceptChunk({ audioData: new Float32Array(8000).fill(0.1), sampleRate: 16000 })

    // Emit a partial result event.
    queueMicrotask(() => streamingRecognizer._emitPartialResult('dreiund'))

    await vi.waitFor(() => expect(onPartial).toHaveBeenCalledTimes(1))
    expect(onPartial.mock.calls[0][0]).toMatchObject({ event: 'partial', result: { partial: 'dreiund' } })

    // Emit a final result event.
    queueMicrotask(() => streamingRecognizer._emitResult('fünfundachtzig'))

    await vi.waitFor(() => expect(onResult).toHaveBeenCalledTimes(1))
    expect(onResult.mock.calls[0][0]).toMatchObject({ event: 'result', result: { text: 'fünfundachtzig' } })

    expect(onError).not.toHaveBeenCalled()

    recognizer.close()
  })
})

describe('model download and cache', () => {
  beforeEach(() => {
    fetchMock.mockReset()
    createModelMock.mockReset()
    resetAsrForTests()
  })

  afterEach(() => {
    delete globalThis.caches
  })

  function installCache() {
    const entries = new Map()
    const cache = {
      entries,
      put: vi.fn((url, response) => {
        entries.set(url, response)
        return Promise.resolve()
      }),
      match: vi.fn((url) => Promise.resolve(entries.get(url) ?? undefined)),
      delete: vi.fn((url) => Promise.resolve(entries.delete(url))),
    }
    globalThis.caches = { open: vi.fn(() => Promise.resolve(cache)) }
    return cache
  }

  afterEach(() => {
    delete globalThis.caches
  })

  it('downloads an archive with progress into the shared cache', async () => {
    const cache = installCache()
    mockModelArchiveFetch()

    const progress = []
    const result = await downloadVoiceModel(EN_KEY, (value) => progress.push(value))

    expect(result).toEqual({ success: true })
    expect(fetchMock).toHaveBeenCalledWith(EN_URL)
    expect(cache.put).toHaveBeenCalledTimes(1)
    expect(cache.put.mock.calls[0][0]).toBe(EN_URL)
    expect(cache.entries.has(EN_URL)).toBe(true)
    expect(progress.length).toBeGreaterThan(0)
    expect(progress[progress.length - 1]).toBe(1)
    expect(await isVoiceModelCached(EN_KEY)).toBe(true)
  })

  it('reports a failed download instead of caching a partial archive', async () => {
    const cache = installCache()
    fetchMock.mockRejectedValue(new Error('offline'))

    await expect(downloadVoiceModel(EN_KEY)).rejects.toThrow(/could not be downloaded/i)
    expect(cache.put).not.toHaveBeenCalled()
    expect(await isVoiceModelCached(EN_KEY)).toBe(false)
  })

  it('reports an interrupted stream as a failed download', async () => {
    installCache()
    let reads = 0
    fetchMock.mockResolvedValue({
      ok: true,
      headers: { get: (name) => (name.toLowerCase() === 'content-length' ? '4096' : null) },
      body: {
        getReader: () => ({
          read: () => {
            reads += 1
            return reads === 1
              ? Promise.resolve({ done: false, value: new Uint8Array(1024) })
              : Promise.reject(new Error('connection aborted'))
          },
        }),
      },
      clone() {
        return this
      },
    })

    await expect(downloadVoiceModel(EN_KEY)).rejects.toThrow('connection aborted')
  })

  it('reports an HTTP error from the app host', async () => {
    installCache()
    fetchMock.mockResolvedValue({ ok: false, status: 404 })

    await expect(downloadVoiceModel(DE_KEY)).rejects.toThrow('404')
  })

  it('rejects an unknown model key', async () => {
    const result = await downloadVoiceModel('nope')
    expect(result.success).toBe(false)
  })

  it('deletes a cached archive and resets a loaded model', async () => {
    const cache = installCache()
    mockModelArchiveFetch()
    await downloadVoiceModel(DE_KEY)
    expect(await isVoiceModelCached(DE_KEY)).toBe(true)

    await deleteVoiceModel(DE_KEY)

    expect(cache.delete).toHaveBeenCalledWith(DE_URL)
    expect(await isVoiceModelCached(DE_KEY)).toBe(false)
  })

  it('answers the cache status without network access', async () => {
    installCache()
    fetchMock.mockRejectedValue(new Error('must not fetch'))

    // A miss is answered locally; fetch is never touched.
    expect(await isVoiceModelCached(DE_KEY)).toBe(false)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('never downloads implicitly when loading offline-only', async () => {
    installCache()
    fetchMock.mockRejectedValue(new Error('must not fetch'))

    const result = await loadAsrModel(DE_KEY, undefined, { offlineOnly: true })

    expect(result.success).toBe(false)
    expect(result.code).toBe('model-missing')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('loads an offline-only model from the cache without a network fetch', async () => {
    const cache = installCache()
    mockModelArchiveFetch()
    await downloadVoiceModel(DE_KEY)
    fetchMock.mockClear()
    createModelMock.mockResolvedValue({ KaldiRecognizer: vi.fn(() => makeFakeRecognizer()) })

    const result = await loadAsrModel(DE_KEY, undefined, { offlineOnly: true })

    expect(result.success).toBe(true)
    // The cached archive was used; no further network request happened.
    expect(fetchMock).not.toHaveBeenCalled()
    expect(await cache.match(DE_URL)).toBeTruthy()
  })
})
