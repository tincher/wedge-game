import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import {
  isRecording,
  isStreaming,
  startRecording,
  stopRecording,
  startStreamingRecording,
  stopStreamingRecording,
  createPlaybackUrl,
} from './recorder.js'

describe('recorder', () => {
  beforeEach(() => {
    // Stop any leaked recording/streaming state from a previously failed test.
    stopStreamingRecording()
    stopRecording()
    vi.useFakeTimers()
    Object.defineProperty(globalThis, 'navigator', {
      value: {
        mediaDevices: {
          getUserMedia: vi.fn(),
        },
      },
      configurable: true,
      writable: true,
    })

    global.MediaRecorder = vi.fn(function MockRecorder(stream) {
      this.stream = stream
      this.state = 'inactive'
      this.mimeType = 'audio/mp4'
      this.ondataavailable = null
      this.onstop = null
      this.onerror = null
      this.start = vi.fn(() => {
        this.state = 'recording'
      })
      this.stop = vi.fn(() => {
        this.state = 'inactive'
        this.ondataavailable?.({ data: new Blob(['fake-audio']) })
        this.onstop?.()
      })
      this.requestData = vi.fn(() => {
        this.ondataavailable?.({ data: new Blob(['fake-audio']) })
      })
    })

    global.AudioContext = vi.fn(function MockAudioContext() {
      this.decodeAudioData = vi.fn(() =>
        Promise.resolve({
          duration: 1,
          numberOfChannels: 1,
          sampleRate: 48000,
          getChannelData: () => new Float32Array(48000).fill(0.1),
        })
      )
      this.close = vi.fn(() => Promise.resolve())
    })

    global.OfflineAudioContext = vi.fn(function MockOfflineContext(channels, length, sampleRate) {
      this.sampleRate = sampleRate
      this.destination = {}
      this.createBufferSource = vi.fn(() => ({
        buffer: null,
        connect: vi.fn(),
        start: vi.fn(),
      }))
      this.startRendering = vi.fn(() =>
        Promise.resolve({
          duration: length / sampleRate,
          numberOfChannels: 1,
          sampleRate,
          getChannelData: () => new Float32Array(length).fill(0.1),
        })
      )
    })

    global.URL = { createObjectURL: vi.fn(() => 'blob:mock-url') }
  })

  afterEach(() => {
    vi.useRealTimers()
    Object.defineProperty(globalThis, 'navigator', {
      value: undefined,
      configurable: true,
      writable: true,
    })
    delete global.MediaRecorder
    delete global.AudioContext
    delete global.OfflineAudioContext
    delete global.URL
  })

  it('reports permission denied', async () => {
    navigator.mediaDevices.getUserMedia.mockRejectedValue(new Error('denied'))
    const onError = vi.fn()

    await startRecording({ onComplete: vi.fn(), onError })

    expect(onError).toHaveBeenCalledTimes(1)
    expect(onError.mock.calls[0][0].message).toContain('access denied')
    expect(isRecording()).toBe(false)
  })

  it('records, stops and returns 16 kHz mono audio', async () => {
    const stream = { getTracks: vi.fn(() => [{ stop: vi.fn() }]) }
    navigator.mediaDevices.getUserMedia.mockResolvedValue(stream)
    const onComplete = vi.fn()
    const onError = vi.fn()

    await startRecording({ onComplete, onError })
    expect(isRecording()).toBe(true)

    stopRecording()
    expect(isRecording()).toBe(false)

    await vi.waitFor(() => expect(onComplete).toHaveBeenCalledTimes(1))
    expect(onError).not.toHaveBeenCalled()

    const result = onComplete.mock.calls[0][0]
    expect(result.sampleRate).toBe(16000)
    expect(result.audioData).toBeInstanceOf(Float32Array)
    expect(result.audioData.length).toBeGreaterThan(0)
  })

  it('auto-stops after the maximum duration', async () => {
    const stream = { getTracks: vi.fn(() => [{ stop: vi.fn() }]) }
    navigator.mediaDevices.getUserMedia.mockResolvedValue(stream)
    const onComplete = vi.fn()

    await startRecording({ onComplete, onError: vi.fn() })
    expect(isRecording()).toBe(true)

    // Fast-forward the auto-stop timer.
    await vi.advanceTimersByTimeAsync(6000)

    await vi.waitFor(() => expect(onComplete).toHaveBeenCalledTimes(1))
    expect(isRecording()).toBe(false)
  }, 10000)

  it('creates a WAV playback URL for debug playback', () => {
    const url = createPlaybackUrl(new Float32Array([0, 0.5, -0.5]), 16000)
    expect(typeof url).toBe('string')
    expect(url).toContain('blob:')
  })

  it('falls back to manual resampling when OfflineAudioContext yields no channel data', async () => {
    // Simulate the iOS home-screen PWA behaviour: startRendering resolves an
    // object without a working getChannelData.
    global.OfflineAudioContext = vi.fn(function MockOfflineContext(channels, length, sampleRate) {
      this.sampleRate = sampleRate
      this.destination = {}
      this.createBufferSource = vi.fn(() => ({
        buffer: null,
        connect: vi.fn(),
        start: vi.fn(),
      }))
      this.startRendering = vi.fn(() =>
        Promise.resolve({ duration: 1, numberOfChannels: 1, sampleRate })
      )
    })

    const stream = { getTracks: vi.fn(() => [{ stop: vi.fn() }]) }
    navigator.mediaDevices.getUserMedia.mockResolvedValue(stream)
    const onComplete = vi.fn()
    const onError = vi.fn()

    await startRecording({ onComplete, onError })
    stopRecording()

    await vi.waitFor(() => expect(onComplete).toHaveBeenCalledTimes(1))
    expect(onError).not.toHaveBeenCalled()

    const result = onComplete.mock.calls[0][0]
    expect(result.sampleRate).toBe(16000)
    expect(result.audioData).toBeInstanceOf(Float32Array)
    // 1 s at 48 kHz source → 16000 samples at 16 kHz.
    expect(result.audioData.length).toBe(16000)
  })

  describe('streaming', () => {
    it('emits audio chunks while recording and stops cleanly', async () => {
      const stream = { getTracks: vi.fn(() => [{ stop: vi.fn() }]) }
      navigator.mediaDevices.getUserMedia.mockResolvedValue(stream)
      const onChunk = vi.fn()
      const onError = vi.fn()

      await startStreamingRecording({ onChunk, onError, intervalMs: 200 })
      expect(isStreaming()).toBe(true)

      // Simulate a dataavailable event with a Blob.
      const blob = new Blob(['fake-audio'], { type: 'audio/mp4' })
      const recorderInstance = MediaRecorder.mock.results[MediaRecorder.mock.results.length - 1].value
      recorderInstance.ondataavailable({ data: blob })

      // Advance timers so the interval triggers accumulation + decode.
      await vi.advanceTimersByTimeAsync(200)
      await vi.waitFor(() => expect(onChunk).toHaveBeenCalledTimes(1))
      expect(onError).not.toHaveBeenCalled()

      const chunk = onChunk.mock.calls[0][0]
      expect(chunk.sampleRate).toBe(16000)
      expect(chunk.audioData).toBeInstanceOf(Float32Array)

      stopStreamingRecording()
      await vi.waitFor(() => expect(isStreaming()).toBe(false))
      expect(onError).not.toHaveBeenCalled()
    })

    it('only emits newly recorded samples across multiple chunks', async () => {
      const stream = { getTracks: vi.fn(() => [{ stop: vi.fn() }]) }
      navigator.mediaDevices.getUserMedia.mockResolvedValue(stream)
      const onChunk = vi.fn()
      const onError = vi.fn()

      let decodeCount = 0
      global.AudioContext = vi.fn(function MockAudioContext() {
        this.decodeAudioData = vi.fn(async () => {
          decodeCount++
          const duration = decodeCount * 0.5
          const sampleRate = 48000
          return {
            duration,
            numberOfChannels: 1,
            sampleRate,
            getChannelData: () => new Float32Array(Math.floor(duration * sampleRate)).fill(0.1),
          }
        })
        this.close = vi.fn(() => Promise.resolve())
      })

      await startStreamingRecording({ onChunk, onError, intervalMs: 200 })
      expect(isStreaming()).toBe(true)

      const recorderInstance = MediaRecorder.mock.results[MediaRecorder.mock.results.length - 1].value
      recorderInstance.ondataavailable({ data: new Blob(['first'], { type: 'audio/mp4' }) })
      await vi.advanceTimersByTimeAsync(200)
      await vi.waitFor(() => expect(onChunk).toHaveBeenCalledTimes(1))

      recorderInstance.ondataavailable({ data: new Blob(['second'], { type: 'audio/mp4' }) })
      await vi.advanceTimersByTimeAsync(200)
      await vi.waitFor(() => expect(onChunk).toHaveBeenCalledTimes(2))

      expect(onError).not.toHaveBeenCalled()
      expect(onChunk.mock.calls[0][0].audioData.length).toBe(8000)
      expect(onChunk.mock.calls[1][0].audioData.length).toBe(8000)

      stopStreamingRecording()
      await vi.waitFor(() => expect(isStreaming()).toBe(false))
    })

    it('reports an interruption when the recorder stops on its own', async () => {
      const stream = { getTracks: vi.fn(() => [{ stop: vi.fn(), addEventListener: vi.fn() }]) }
      navigator.mediaDevices.getUserMedia.mockResolvedValue(stream)
      const onChunk = vi.fn()
      const onError = vi.fn()

      await startStreamingRecording({ onChunk, onError, intervalMs: 200 })
      expect(isStreaming()).toBe(true)

      const recorderInstance = MediaRecorder.mock.results[MediaRecorder.mock.results.length - 1].value
      // Simulate iOS killing the recording (audio-session interruption).
      recorderInstance.state = 'inactive'
      recorderInstance.onstop()

      expect(onError).toHaveBeenCalledTimes(1)
      expect(onError.mock.calls[0][0].code).toBe('recording-interrupted')
      expect(isStreaming()).toBe(false)
    })

    it('does not report an error on intentional stop', async () => {
      const stream = { getTracks: vi.fn(() => [{ stop: vi.fn(), addEventListener: vi.fn() }]) }
      navigator.mediaDevices.getUserMedia.mockResolvedValue(stream)
      const onError = vi.fn()

      await startStreamingRecording({ onChunk: vi.fn(), onError, intervalMs: 200 })
      stopStreamingRecording()

      expect(onError).not.toHaveBeenCalled()
      expect(isStreaming()).toBe(false)
    })

    it('reports permission denied for streaming', async () => {
      navigator.mediaDevices.getUserMedia.mockRejectedValue(new Error('denied'))
      const onChunk = vi.fn()
      const onError = vi.fn()

      await startStreamingRecording({ onChunk, onError })

      expect(onError).toHaveBeenCalledTimes(1)
      expect(onError.mock.calls[0][0].message).toContain('access denied')
      expect(isStreaming()).toBe(false)
    })
  })
})
