import { describe, it, expect, vi, beforeEach } from 'vitest'

const pipelineMock = vi.fn()

vi.mock('@huggingface/transformers', () => ({
  pipeline: (...args) => pipelineMock(...args),
}))

// Re-import after mocking so the module uses the mock.
const { loadAsrModel, transcribe, getAsrStatus, resetAsrForTests, DEFAULT_MODEL, ASR_MODELS } = await import('./asr.js')

describe('asr', () => {
  beforeEach(() => {
    pipelineMock.mockReset()
    resetAsrForTests()
  })

  it('loads the default model and reports ready status', async () => {
    pipelineMock.mockResolvedValue({ name: 'fake-pipeline' })

    const progressValues = []
    const result = await loadAsrModel(DEFAULT_MODEL, (p) => progressValues.push(p))

    expect(result.success).toBe(true)
    expect(result.model).toBe(DEFAULT_MODEL)
    expect(getAsrStatus().state).toBe('ready')
    expect(getAsrStatus().model).toBe(DEFAULT_MODEL)
    expect(pipelineMock).toHaveBeenCalledTimes(1)
    const callArgs = pipelineMock.mock.calls[0]
    expect(callArgs[0]).toBe('automatic-speech-recognition')
    expect(callArgs[1]).toBe(ASR_MODELS[DEFAULT_MODEL])
    expect(callArgs[2].dtype).toBe('q8')
    expect(typeof callArgs[2].progress_callback).toBe('function')
  })

  it('reuses an already loaded pipeline', async () => {
    pipelineMock.mockResolvedValue({ name: 'fake-pipeline' })

    await loadAsrModel(DEFAULT_MODEL)
    expect(pipelineMock).toHaveBeenCalledTimes(1)

    const second = await loadAsrModel(DEFAULT_MODEL)
    expect(second.success).toBe(true)
    expect(pipelineMock).toHaveBeenCalledTimes(1)
  })

  it('reports errors and exposes them in status', async () => {
    pipelineMock.mockRejectedValue(new Error('model failed'))

    const result = await loadAsrModel('base')

    expect(result.success).toBe(false)
    expect(result.error).toBe('model failed')
    expect(getAsrStatus().state).toBe('error')
  })

  it('transcribes audio using the loaded pipeline', async () => {
    const fakePipeline = vi.fn().mockResolvedValue({ text: 'dreiundsiebzig' })
    pipelineMock.mockResolvedValue(fakePipeline)

    await loadAsrModel(DEFAULT_MODEL)
    const text = await transcribe(new Float32Array(16000), 16000)

    expect(text).toBe('dreiundsiebzig')
    expect(fakePipeline).toHaveBeenCalledTimes(1)
    const options = fakePipeline.mock.calls[0][1]
    expect(options.language).toBe('de')
    expect(options.task).toBe('transcribe')
    expect(options.sampling_rate).toBe(16000)
  })
})
