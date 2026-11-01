import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

let capturedSessionViewProps = null
let capturedStatsViewProps = null
let capturedSetupViewProps = null

const mockShots = []
let mockShotId = 0

vi.mock('../repos/clubsRepo.js', () => ({
  getAllClubs: vi.fn(() => Promise.resolve([{ id: 'club-1', name: 'SW', minDistance: 60, maxDistance: 110, unit: 'yd' }])),
  createClub: vi.fn(),
  updateClub: vi.fn(),
  deleteClub: vi.fn(),
}))

vi.mock('../repos/settingsRepo.js', () => ({
  getSettings: vi.fn(() => Promise.resolve({ unit: 'yd', threshold: 5, thresholdUnit: 'yd', ttsLang: 'de-DE', voiceEnabled: true })),
  updateSettings: vi.fn((updates) => Promise.resolve({ unit: 'yd', threshold: 5, thresholdUnit: 'yd', ttsLang: 'de-DE', voiceEnabled: true, ...updates })),
}))

vi.mock('../repos/sessionsRepo.js', () => ({
  createSession: vi.fn(({ clubId, clubName, mode, rangeMin, rangeMax, unit }) =>
    Promise.resolve({ id: 'session-1', clubId, clubName, mode, rangeMin, rangeMax, unit, startedAt: new Date().toISOString(), endedAt: null })
  ),
  endSession: vi.fn((id) => Promise.resolve({ id, endedAt: new Date().toISOString() })),
}))

vi.mock('../repos/shotsRepo.js', () => ({
  createShot: vi.fn((data) => {
    mockShotId += 1
    const shot = { id: `shot-${mockShotId}`, ...data, createdAt: new Date().toISOString() }
    mockShots.push(shot)
    return Promise.resolve(shot)
  }),
  deleteShot: vi.fn(),
  getShotsBySession: vi.fn(() => Promise.resolve([...mockShots])),
  updateShot: vi.fn((id, updates) => Promise.resolve({ id, ...updates })),
}))

vi.mock('../logic/randomTarget.js', () => ({
  randomInteger: vi.fn(() => 80),
}))

vi.mock('../logic/stats.js', () => ({
  computeStats: vi.fn(() => ({ total: { count: 0, withinThresholdPercent: 0, averageDeviation: 0 }, byClub: [] })),
}))

vi.mock('./setupView.js', () => ({
  renderSetupView: vi.fn((props) => {
    capturedSetupViewProps = props
    const el = document.createElement('div')
    el.id = 'setup-view'
    return el
  }),
}))

vi.mock('./sessionView.js', () => ({
  renderSessionView: vi.fn((props) => {
    capturedSessionViewProps = props
    const el = document.createElement('div')
    el.id = 'session-view'
    return el
  }),
}))

vi.mock('./configView.js', () => ({
  renderConfigView: vi.fn(() => document.createElement('div')),
}))

vi.mock('./statsView.js', () => ({
  renderStatsView: vi.fn((props) => {
    capturedStatsViewProps = props
    const el = document.createElement('div')
    el.id = 'stats-view'
    return el
  }),
}))

const continuousCaptureOptions = []
let continuousCaptureActive = false

vi.mock('../voice/voiceInput.js', () => ({
  prepareVoiceModel: vi.fn(() => Promise.resolve()),
  startContinuousVoiceCapture: vi.fn((options) => {
    continuousCaptureOptions.push(options)
    continuousCaptureActive = true
  }),
  stopContinuousVoiceCapture: vi.fn(() => {
    continuousCaptureActive = false
  }),
  isContinuousVoiceCaptureActive: vi.fn(() => continuousCaptureActive),
  getVoiceStateLabel: vi.fn((state) => state),
  VOICE_STATES: {
    IDLE: 'idle',
    LOADING: 'loading',
    LISTENING: 'listening',
    RECOGNIZING: 'recognizing',
    ERROR: 'error',
  },
  DEFAULT_MODEL: 'vosk',
  ASR_MODELS: { vosk: 'vosk-model-small-de-0.15' },
}))

vi.mock('../voice/asr.js', () => ({
  getAsrStatus: vi.fn(() => ({ state: 'ready' })),
}))

const { initApp } = await import('./app.js')

describe('app', () => {
  let container
  let originalSpeechSynthesis
  let originalAudioContext

  beforeEach(() => {
    const mockEl = () => ({
      innerHTML: '',
      className: '',
      classList: { add: vi.fn(), remove: vi.fn(), contains: vi.fn() },
      appendChild: vi.fn(),
      addEventListener: vi.fn(),
      setAttribute: vi.fn(),
      querySelector: vi.fn(() => null),
      querySelectorAll: vi.fn(() => []),
      textContent: '',
    })
    globalThis.document = {
      createElement: vi.fn(() => mockEl()),
    }
    globalThis.SpeechSynthesisUtterance = vi.fn(function MockUtterance(text) {
      this.text = text
      this.lang = ''
      this.voice = null
      this.onend = null
      this.onerror = null
    })
    globalThis.window = {
      addEventListener: vi.fn(),
      speechSynthesis: {
        cancel: vi.fn(),
        speak: vi.fn((utterance) => utterance.onend?.()),
        getVoices: vi.fn(() => []),
      },
      AudioContext: globalThis.AudioContext,
      SpeechSynthesisUtterance: globalThis.SpeechSynthesisUtterance,
      __E2E_VOICE_MOCK__: false,
    }
    Object.defineProperty(globalThis, 'navigator', {
      value: {
        onLine: true,
        serviceWorker: { addEventListener: vi.fn() },
        mediaDevices: { getUserMedia: vi.fn() },
      },
      configurable: true,
      writable: true,
    })
    container = globalThis.document.createElement('div')
    capturedSessionViewProps = null
    capturedStatsViewProps = null
    capturedSetupViewProps = null
    continuousCaptureOptions.length = 0
    continuousCaptureActive = false
    mockShots.length = 0
    mockShotId = 0
    vi.useFakeTimers()

    originalSpeechSynthesis = globalThis.speechSynthesis
    const utterances = []
    const speechSynthesisMock = {
      cancel: vi.fn(),
      speak: vi.fn((utterance) => {
        utterances.push(utterance)
        queueMicrotask(() => utterance.onend?.())
      }),
      getVoices: vi.fn(() => []),
    }
    speechSynthesisMock._utterances = utterances
    globalThis.speechSynthesis = speechSynthesisMock
    globalThis.window.speechSynthesis = speechSynthesisMock

    originalAudioContext = globalThis.AudioContext
    globalThis.AudioContext = vi.fn(function MockAudioContext() {
      this.destination = {}
      this.currentTime = 0
      this.createOscillator = vi.fn(() => ({
        type: 'sine',
        frequency: { value: 0 },
        connect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
      }))
      this.createGain = vi.fn(() => ({
        gain: {
          setValueAtTime: vi.fn(),
          exponentialRampToValueAtTime: vi.fn(),
        },
        connect: vi.fn(),
      }))
    })
    globalThis.window.AudioContext = globalThis.AudioContext
  })

  afterEach(() => {
    vi.useRealTimers()
    globalThis.speechSynthesis = originalSpeechSynthesis
    globalThis.AudioContext = originalAudioContext
  })

  async function startSession(app) {
    capturedSetupViewProps.onStartSession({ clubId: 'club-1', rangeMin: 60, rangeMax: 110, mode: 'carry' })
    // vi.waitFor only keeps polling while the callback throws – a falsy return
    // resolves it immediately.
    await vi.waitFor(() => {
      if (capturedSessionViewProps === null) throw new Error('session view not rendered yet')
    })
  }

  it('starts continuous voice capture when a session starts', async () => {
    await initApp(container)
    await startSession()

    expect(continuousCaptureOptions.length).toBe(1)
    expect(continuousCaptureActive).toBe(true)
  })

  it('transitions to confirming-countdown on voice result and starts countdown', async () => {
    await initApp(container)
    await startSession()

    continuousCaptureOptions[0].onResult({ value: 73, transcript: 'dreiundsiebzig' })

    await vi.waitFor(() => capturedSessionViewProps?.machine?.state === 'confirming-countdown')
    expect(capturedSessionViewProps.machine.context.inputValue).toBe('73')
    expect(capturedSessionViewProps.countdownRemaining).toBeGreaterThan(0)
  })

  it('auto-confirms after 3 seconds and saves the shot', async () => {
    await initApp(container)
    await startSession()

    continuousCaptureOptions[0].onResult({ value: 73, transcript: 'dreiundsiebzig' })

    await vi.waitFor(() => capturedSessionViewProps?.machine?.state === 'confirming-countdown')

    await vi.advanceTimersByTimeAsync(3000)

    await vi.waitFor(() => capturedSessionViewProps?.machine?.state === 'awaiting-result')
    expect(mockShots).toHaveLength(1)
    expect(mockShots[0].actualDistance).toBe(73)
  })

  it('ignores voice results while TTS is speaking', async () => {
    await initApp(container)
    await startSession()

    // Prevent the next TTS utterance (value announcement) from completing so
    // isSpeaking stays true when the second result arrives.
    globalThis.speechSynthesis.speak.mockImplementationOnce(() => {})

    continuousCaptureOptions[0].onResult({ value: 73, transcript: 'dreiundsiebzig' })

    await vi.waitFor(() => capturedSessionViewProps?.machine?.state === 'confirming-countdown')

    // Second result while TTS is still speaking should be ignored.
    continuousCaptureOptions[0].onResult({ value: 85, transcript: 'fünfundachtzig' })

    await vi.advanceTimersByTimeAsync(50)

    expect(capturedSessionViewProps?.machine?.state).toBe('confirming-countdown')
    expect(capturedSessionViewProps?.machine?.context?.inputValue).toBe('73')
  })

  it('accepts voice results again after the TTS watchdog expires', async () => {
    await initApp(container)
    await startSession()

    // Simulate iOS never firing onend/onerror for this utterance.
    globalThis.speechSynthesis.speak.mockImplementationOnce(() => {})

    continuousCaptureOptions[0].onResult({ value: 73, transcript: 'dreiundsiebzig' })
    await vi.waitFor(() => capturedSessionViewProps?.machine?.state === 'confirming-countdown')

    // Advancing past the watchdog (3.5 s) also fires the 3 s confirm timer,
    // which saves the shot and returns to awaiting-result.
    await vi.advanceTimersByTimeAsync(3600)
    await vi.waitFor(() => capturedSessionViewProps?.machine?.state === 'awaiting-result')

    // isSpeaking must have recovered: a new result is accepted again.
    continuousCaptureOptions[0].onResult({ value: 85, transcript: 'fünfundachtzig' })
    await vi.waitFor(() => capturedSessionViewProps?.machine?.state === 'confirming-countdown')
    expect(capturedSessionViewProps.machine.context.inputValue).toBe('85')
  })

  it('plays a confirmation tone on auto-confirm', async () => {
    await initApp(container)
    await startSession()

    continuousCaptureOptions[0].onResult({ value: 73, transcript: 'dreiundsiebzig' })

    await vi.waitFor(() => capturedSessionViewProps?.machine?.state === 'confirming-countdown')

    await vi.advanceTimersByTimeAsync(3000)

    await vi.waitFor(() => capturedSessionViewProps?.machine?.state === 'awaiting-result')
    expect(globalThis.AudioContext).toHaveBeenCalled()
  })

  it('ends the session and stops voice capture', async () => {
    await initApp(container)
    await startSession()

    expect(continuousCaptureActive).toBe(true)

    capturedSessionViewProps.onEndSession()

    await vi.waitFor(() => capturedStatsViewProps !== null)
    expect(continuousCaptureActive).toBe(false)
  })

  it('lets manual input override a voice value and resets the countdown', async () => {
    await initApp(container)
    await startSession()

    continuousCaptureOptions[0].onResult({ value: 73, transcript: 'dreiundsiebzig' })
    await vi.waitFor(() => capturedSessionViewProps?.machine?.state === 'confirming-countdown')

    // Advance partially through the countdown.
    await vi.advanceTimersByTimeAsync(1500)

    capturedSessionViewProps.onInputValue('88')
    await vi.waitFor(() => capturedSessionViewProps?.machine?.context?.inputValue === '88')

    // The old 1.5 s timer should have been cleared; advance another 1.5 s
    // would have triggered the old timer if it was not reset.
    await vi.advanceTimersByTimeAsync(1500)
    expect(mockShots).toHaveLength(0)

    // After the full 3 s from the manual input the shot is saved with 88.
    await vi.advanceTimersByTimeAsync(1500)
    expect(mockShots).toHaveLength(1)
    expect(mockShots[0].actualDistance).toBe(88)
  })

  it('updates a shot from the stats view and refreshes stats', async () => {
    const { updateShot } = await import('../repos/shotsRepo.js')
    await initApp(container)
    await startSession()

    continuousCaptureOptions[0].onResult({ value: 73, transcript: 'dreiundsiebzig' })
    await vi.advanceTimersByTimeAsync(3000)
    await vi.waitFor(() => capturedSessionViewProps?.machine?.state === 'awaiting-result')

    capturedSessionViewProps.onEndSession()
    await vi.waitFor(() => capturedStatsViewProps !== null)

    capturedStatsViewProps.onUpdateShot('shot-1', { actualDistance: 75 })
    await vi.waitFor(() => updateShot.mock.calls.length > 0)
    expect(updateShot).toHaveBeenCalledWith('shot-1', { actualDistance: 75 })
  })

  it('deletes a shot from the stats view and refreshes stats', async () => {
    const { deleteShot } = await import('../repos/shotsRepo.js')
    await initApp(container)
    await startSession()

    continuousCaptureOptions[0].onResult({ value: 73, transcript: 'dreiundsiebzig' })
    await vi.advanceTimersByTimeAsync(3000)
    await vi.waitFor(() => capturedSessionViewProps?.machine?.state === 'awaiting-result')

    capturedSessionViewProps.onEndSession()
    await vi.waitFor(() => capturedStatsViewProps !== null)

    capturedStatsViewProps.onDeleteShot('shot-1')
    await vi.waitFor(() => deleteShot.mock.calls.length > 0)
    expect(deleteShot).toHaveBeenCalledWith('shot-1')
  })
})
