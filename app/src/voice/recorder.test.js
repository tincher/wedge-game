import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { isRecording, startRecording, stopRecording, createPlaybackUrl } from './recorder.js'

describe('recorder', () => {
  beforeEach(() => {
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
    expect(onError.mock.calls[0][0].message).toContain('verweigert')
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
})
