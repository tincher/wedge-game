import { changeLanguage, i18n } from '../i18n/index.js'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

let capturedSessionViewProps = null
let capturedStatsViewProps = null
let capturedSetupViewProps = null
let capturedConfigViewProps = null
let capturedPrivacyViewProps = null

const mockShots = []
let mockShotId = 0
const mockSessions = []

vi.mock('../repos/clubsRepo.js', () => ({
  getAllClubs: vi.fn(() => Promise.resolve([{ id: 'club-1', name: 'SW', minDistance: 60, maxDistance: 110, unit: 'yd' }])),
  createClub: vi.fn(),
  updateClub: vi.fn(),
  deleteClub: vi.fn(),
  restoreClub: vi.fn((club) => Promise.resolve(club)),
}))

vi.mock('../repos/settingsRepo.js', () => ({
  getSettings: vi.fn(() => Promise.resolve({ unit: 'yd', thresholdMode: 'absolute', threshold: 5, thresholdUnit: 'm', ttsLang: 'de-DE', voiceEnabled: true })),
  updateSettings: vi.fn((updates) => Promise.resolve({ unit: 'yd', thresholdMode: 'absolute', threshold: 5, thresholdUnit: 'm', ttsLang: 'de-DE', voiceEnabled: true, ...updates })),
}))

// The auth mode is discovered at boot (public endpoint, no secret). The real
// client is covered by authService.test.js and appSync.test.js; here it must
// simply not reach the network.
vi.mock('../auth/authService.js', () => ({
  probeAuthMode: vi.fn(() => Promise.resolve(null)),
  discoverAuthMode: vi.fn(() => Promise.resolve('single')),
  isPasskeySupported: vi.fn(() => false),
  requestMagicLink: vi.fn(() => Promise.resolve(true)),
  verifyMagicLink: vi.fn(() => Promise.reject(new Error('no boot code in this suite'))),
  revokeSession: vi.fn(() => Promise.resolve(true)),
  registerPasskey: vi.fn(() => Promise.resolve(true)),
  signInWithPasskey: vi.fn(),
}))

// The account store lives in IndexedDB. This suite runs on fake timers (so
// fake-indexeddb requests never complete) and mocks every repository; the
// account is mocked like the others (the store itself is covered by
// repos/accountRepo.test.js).
vi.mock('../repos/accountRepo.js', () => ({
  emptyAccount: vi.fn(() => ({ id: 'global', token: null, email: null, userId: null, expiresAt: null, signedIn: false })),
  isSignedIn: vi.fn((account) => Boolean(account?.token)),
  getAccount: vi.fn(() => Promise.resolve({ id: 'global', token: null, email: null, userId: null, expiresAt: null, signedIn: false })),
  saveSession: vi.fn((session) => Promise.resolve({ id: 'global', ...session, signedIn: true })),
  clearAccount: vi.fn(() => Promise.resolve({ id: 'global', token: null, email: null, userId: null, expiresAt: null, signedIn: false })),
}))

vi.mock('../repos/sessionsRepo.js', () => ({
  createSession: vi.fn((data) => {
    const session = { id: 'session-1', ...data, startedAt: new Date().toISOString(), endedAt: null }
    mockSessions.push(session)
    return Promise.resolve(session)
  }),
  endSession: vi.fn((id) => {
    const session = mockSessions.find((s) => s.id === id)
    const endedAt = new Date().toISOString()
    if (session) session.endedAt = endedAt
    return Promise.resolve({ id, endedAt })
  }),
  getAllSessions: vi.fn(() => Promise.resolve([...mockSessions])),
  getSession: vi.fn((id) => Promise.resolve(mockSessions.find((s) => s.id === id) ?? null)),
  closeStaleSessions: vi.fn(() => Promise.resolve(0)),
}))

vi.mock('../repos/shotsRepo.js', () => ({
  createShot: vi.fn((data) => {
    mockShotId += 1
    const shot = { id: `shot-${mockShotId}`, ...data, createdAt: new Date().toISOString() }
    mockShots.push(shot)
    return Promise.resolve(shot)
  }),
  deleteShot: vi.fn((id) => {
    const index = mockShots.findIndex((shot) => shot.id === id)
    if (index >= 0) mockShots.splice(index, 1)
    return Promise.resolve()
  }),
  getShot: vi.fn((id) => Promise.resolve(mockShots.find((shot) => shot.id === id) ?? null)),
  restoreShot: vi.fn((shot) => {
    mockShots.push(shot)
    return Promise.resolve(shot)
  }),
  getShotsBySession: vi.fn(() => Promise.resolve([...mockShots])),
  getAllShots: vi.fn(() => Promise.resolve([...mockShots])),
  updateShot: vi.fn((id, updates) => Promise.resolve({ id, ...updates })),
}))

vi.mock('../logic/randomTarget.js', () => ({
  randomInteger: vi.fn(() => 80),
}))

vi.mock('../logic/stats.js', () => ({
  computeStats: vi.fn(() => ({ total: { count: 0, withinThresholdPercent: 0, averageDeviation: 0 }, byClub: [] })),
  // historyStats delegates the per-shot decision to the real logic; the app
  // test only asserts the counts, so every scorable shot counts as inside.
  isWithinTolerance: vi.fn(() => true),
}))

vi.mock('./setupView.js', async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    renderSetupView: vi.fn((props) => {
      capturedSetupViewProps = props
      const el = document.createElement('div')
      el.id = 'setup-view'
      return el
    }),
  }
})

let capturedSessionsViewProps = null

vi.mock('./sessionsView.js', () => ({
  renderSessionsView: vi.fn((props) => {
    capturedSessionsViewProps = props
    const el = document.createElement('div')
    el.id = 'sessions-view'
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

vi.mock('./configView.js', async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    renderConfigView: vi.fn((props) => {
      capturedConfigViewProps = props
      return document.createElement('div')
    }),
  }
})

vi.mock('./statsView.js', () => ({
  renderStatsView: vi.fn((props) => {
    capturedStatsViewProps = props
    const el = document.createElement('div')
    el.id = 'stats-view'
    return el
  }),
}))

vi.mock('./privacyView.js', () => ({
  renderPrivacyView: vi.fn((props) => {
    capturedPrivacyViewProps = props
    const el = document.createElement('div')
    el.id = 'privacy-view'
    return el
  }),
}))

const continuousCaptureOptions = []
let continuousCaptureActive = false
const mockVoiceRuntime = { prepareVoiceModel: vi.fn(() => Promise.resolve()) }
let voiceRuntimePromise = null
const loadVoiceRuntime = vi.fn(() => {
  // Memoised like the real facade: repeated calls share one import.
  if (!voiceRuntimePromise) voiceRuntimePromise = Promise.resolve(mockVoiceRuntime)
  return voiceRuntimePromise
})

vi.mock('../voice/voiceRuntime.js', () => ({
  loadVoiceRuntime,
  startCapture: vi.fn((options) => {
    continuousCaptureOptions.push(options)
    continuousCaptureActive = true
    return true
  }),
  stopCapture: vi.fn(() => {
    continuousCaptureActive = false
  }),
  isCaptureActive: vi.fn(() => continuousCaptureActive),
}))

vi.mock('../voice/asr.js', () => ({
  getAsrStatus: vi.fn(() => ({ state: 'ready' })),
  isVoiceModelCached: vi.fn(() => Promise.resolve(true)),
  downloadVoiceModel: vi.fn(() => Promise.resolve({ success: true })),
  deleteVoiceModel: vi.fn(() => Promise.resolve({ success: true })),
}))

vi.mock('../sync/syncService.js', () => ({
  isPending: (record) => (record?.syncStatus ?? 'pending') !== 'synced',
  syncNow: vi.fn(() => Promise.resolve({ status: 'success', count: 0 })),
  testConnection: vi.fn(() => Promise.resolve(true)),
}))

vi.mock('../sync/retention.js', () => ({
  runRetentionCleanup: vi.fn(() => Promise.resolve({ removed: 0 })),
}))

vi.mock('../export/csvExportService.js', () => ({
  exportSessionCsv: vi.fn(() =>
    Promise.resolve({ ok: true, fileName: 'wedge-session-2026-11-27.csv', rowCount: 1 })
  ),
  exportAllSessionsCsv: vi.fn(() =>
    Promise.resolve({ ok: true, fileName: 'wedge-all-sessions-2026-11-27.csv', rowCount: 1 })
  ),
}))

vi.mock('../export/serverCsvExportService.js', () => ({
  exportServerCsv: vi.fn(() =>
    Promise.resolve({ ok: true, fileName: 'wedge-server-all-sessions-2026-11-27.csv', csv: '' })
  ),
}))

const { initApp } = await import('./app.js')
const settingsRepo = await import('../repos/settingsRepo.js')
const clubsRepo = await import('../repos/clubsRepo.js')
const sessionsRepo = await import('../repos/sessionsRepo.js')
const syncService = await import('../sync/syncService.js')
const authService = await import('../auth/authService.js')
const configView = await import('./configView.js')
const asr = await import('../voice/asr.js')
const setupView = await import('./setupView.js')
const sessionsView = await import('./sessionsView.js')
const statsView = await import('./statsView.js')
const csvExportService = await import('../export/csvExportService.js')
const serverCsvExportService = await import('../export/serverCsvExportService.js')
const statsLogic = await import('../logic/stats.js')

/**
 * Minimal in-memory History/Location pair for jsdom-free tests. `back()`
 * dispatches popstate synchronously, so an in-app back (which calls
 * `history.back()`) is observable without timers.
 */
function createFakeNavigation(initialHash = '') {
  const listeners = new Map()
  const entries = [{ state: null, hash: initialHash }]
  let position = 0
  const location = { pathname: '/', search: '', hash: initialHash }

  function setHash(url) {
    return typeof url === 'string' && url.startsWith('#') ? url : ''
  }

  const history = {
    get state() {
      return entries[position].state
    },
    get length() {
      return entries.length
    },
    pushState(state, _title, url) {
      entries.splice(position + 1)
      entries.push({ state, hash: setHash(url) })
      position = entries.length - 1
      location.hash = entries[position].hash
    },
    replaceState(state, _title, url) {
      entries[position] = { state, hash: setHash(url) }
      location.hash = entries[position].hash
    },
    back() {
      if (position === 0) return
      position -= 1
      location.hash = entries[position].hash
      for (const listener of listeners.get('popstate') ?? []) listener()
    },
  }

  const win = {
    addEventListener(type, listener) {
      if (!listeners.has(type)) listeners.set(type, [])
      listeners.get(type).push(listener)
    },
    removeEventListener(type, listener) {
      const list = listeners.get(type)
      if (list) listeners.set(type, list.filter((fn) => fn !== listener))
    },
    location,
    history,
  }

  return { win, location, history }
}


describe('app', () => {
  let container
  let originalSpeechSynthesis
  let originalAudioContext
  let navigation

  beforeEach(() => {
    navigation = createFakeNavigation()
    const mockEl = () => {
      const el = {
        innerHTML: '',
        className: '',
        id: '',
        hidden: false,
        classList: { add: vi.fn(), remove: vi.fn(), contains: vi.fn(), toggle: vi.fn() },
        appendChild: vi.fn((child) => {
          el.children.push(child)
          return child
        }),
        addEventListener: vi.fn((type, listener) => {
          ;(el.listeners[type] ??= []).push(listener)
        }),
        focus: vi.fn(function () {
          globalThis.document.activeElement = this
        }),
        scrollIntoView: vi.fn(),
        setAttribute: vi.fn(),
        querySelector: vi.fn(() => null),
        querySelectorAll: vi.fn(() => []),
        textContent: '',
        children: [],
        listeners: {},
      }
      return el
    }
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
      location: navigation.location,
      history: navigation.history,
    }
    Object.defineProperty(globalThis, 'navigator', {
      value: {
        language: 'de-DE',
        onLine: true,
        serviceWorker: {
          addEventListener: vi.fn(),
          register: vi.fn(() => Promise.resolve({ active: { state: 'activated' } })),
          getRegistration: vi.fn(() => Promise.resolve({ active: { state: 'activated' } })),
          ready: Promise.resolve({ active: { state: 'activated' } }),
        },
        mediaDevices: { getUserMedia: vi.fn() },
      },
      configurable: true,
      writable: true,
    })
    container = globalThis.document.createElement('div')
    capturedSessionViewProps = null
    capturedStatsViewProps = null
    capturedSetupViewProps = null
    capturedSessionsViewProps = null
    capturedConfigViewProps = null
    capturedPrivacyViewProps = null
    continuousCaptureOptions.length = 0
    continuousCaptureActive = false
    voiceRuntimePromise = null
    loadVoiceRuntime.mockClear()
    mockVoiceRuntime.prepareVoiceModel.mockClear()
    mockShots.length = 0
    mockShotId = 0
    mockSessions.length = 0
    clubsRepo.getAllClubs.mockResolvedValue([
      { id: 'club-1', name: 'SW', minDistance: 60, maxDistance: 110, unit: 'yd' },
    ])
    sessionsRepo.createSession.mockClear()
    sessionsRepo.closeStaleSessions.mockClear()
    settingsRepo.updateSettings.mockClear()
    settingsRepo.getSettings.mockReset()
    globalThis.sessionStorage?.clear()
    settingsRepo.getSettings.mockImplementation(() =>
      Promise.resolve({
        unit: 'yd',
        thresholdMode: 'absolute',
        threshold: 5,
        thresholdUnit: 'm',
        voiceModels: ['vosk-model-small-de-0.15'],
        voiceEnabled: true,
      })
    )
    syncService.syncNow.mockReset()
    syncService.syncNow.mockResolvedValue({ status: 'success', count: 0 })
    syncService.testConnection.mockClear()
    syncService.testConnection.mockResolvedValue(true)
    authService.probeAuthMode.mockReset()
    authService.probeAuthMode.mockResolvedValue(null)
    configView.renderConfigView.mockClear()
    csvExportService.exportSessionCsv.mockClear()
    csvExportService.exportAllSessionsCsv.mockClear()
    serverCsvExportService.exportServerCsv.mockClear()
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
      // speak() re-arms its watchdog while TTS reports itself as speaking;
      // tests that want a hanging utterance set these to true explicitly.
      speaking: false,
      pending: false,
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

  it('starts even when closing stale sessions fails', async () => {
    sessionsRepo.closeStaleSessions.mockRejectedValueOnce(new Error('db unavailable'))

    await initApp(container)

    // The setup still renders; the failure is a banner like a load error.
    expect(capturedSetupViewProps).not.toBeNull()
    const banner = container.appendChild.mock.calls
      .map(([node]) => node)
      .find((node) => node.className === 'error-banner')
    expect(banner?.textContent).toBe('db unavailable')
  })

  it('discovers the stored server auth mode at boot without a secret or a test', async () => {
    authService.probeAuthMode.mockResolvedValueOnce('multi')
    settingsRepo.getSettings.mockResolvedValue({
      unit: 'yd',
      thresholdMode: 'absolute',
      threshold: 5,
      thresholdUnit: 'm',
      voiceEnabled: false,
      syncEnabled: true,
      serverUrl: 'https://sync.example.test',
      authMode: 'single',
    })

    await initApp(container)

    await vi.waitFor(() =>
      expect(settingsRepo.updateSettings).toHaveBeenCalledWith({ authMode: 'multi' })
    )
    expect(authService.probeAuthMode).toHaveBeenCalledWith('https://sync.example.test')
    expect(syncService.testConnection).not.toHaveBeenCalled()
    // The probe is fire-and-forget: local play starts anyway.
    expect(capturedSetupViewProps).not.toBeNull()
  })

  it('probes no auth mode when sync is off', async () => {
    await initApp(container)

    expect(authService.probeAuthMode).not.toHaveBeenCalled()
    expect(capturedSetupViewProps).not.toBeNull()
  })

  /** Every render appends the same status node again – collect the appends. */
  function statusBars() {
    return container.appendChild.mock.calls
      .map(([node]) => node)
      .filter(
        (node) => typeof node.className === 'string' && node.className.startsWith('status-bar')
      )
  }

  /** The status node is created once and re-attached, so this is stable. */
  function lastStatusBar() {
    return statusBars().at(-1)
  }

  function statusPart(status, className) {
    return status?.children.find(
      (child) =>
        typeof child.className === 'string' && child.className.split(' ').includes(className)
    )
  }

  function statusText(status = lastStatusBar()) {
    return statusPart(status, 'status-bar-text')?.textContent
  }

  function statusHint(status = lastStatusBar()) {
    return statusPart(status, 'status-bar-hint')
  }

  function statusRetry(status = lastStatusBar()) {
    return statusPart(status, 'status-bar-retry')
  }

  /** All appended error banners (same instance is re-appended on a render). */
  function errorBanners() {
    return container.appendChild.mock.calls
      .map(([node]) => node)
      .filter(
        (node) => typeof node.className === 'string' && node.className.includes('error-banner')
      )
  }

  function hasRoleAlert(node) {
    return node.setAttribute.mock.calls.some(([name, value]) => name === 'role' && value === 'alert')
  }

  it('names the preparation status as preparation, not as initialization', async () => {
    // No service worker support and online: the app is preparing offline use.
    Object.defineProperty(globalThis, 'navigator', {
      value: { language: 'de-DE', onLine: true, mediaDevices: { getUserMedia: vi.fn() } },
      configurable: true,
      writable: true,
    })

    await initApp(container)

    const status = lastStatusBar()
    expect(status.className).toContain('pending')
    expect(statusText(status)).toBe('Wird vorbereitet …')
  })

  it('keeps the ready status wording', async () => {
    await initApp(container)

    await vi.waitFor(() => expect(statusText()).toBe('Offline-fähig'))
    expect(lastStatusBar().className).toContain('ready')
  })

  it('keeps the offline status wording', async () => {
    Object.defineProperty(globalThis.navigator, 'onLine', {
      value: false,
      configurable: true,
      writable: true,
    })

    await initApp(container)

    const status = lastStatusBar()
    expect(status.className).toContain('offline')
    expect(statusText(status)).toBe('Offline – App funktioniert lokal weiter')
  })

  it('ends the preparation status when the registration rejects', async () => {
    globalThis.navigator.serviceWorker.getRegistration.mockResolvedValue(undefined)
    globalThis.navigator.serviceWorker.register.mockRejectedValueOnce(new Error('blocked'))

    await initApp(container)

    await vi.waitFor(() => expect(lastStatusBar().className).toContain('failed'))
    const status = lastStatusBar()
    expect(statusText(status)).toBe('Offline mode could not be set up.')
    expect(statusHint(status).textContent).toBe(
      'The app keeps working, but it is not available offline.'
    )
    expect(statusHint(status).hidden).toBe(false)
    expect(statusRetry(status).hidden).toBe(false)
    expect(statusRetry(status).textContent).toBe('Erneut versuchen')
  })

  it('ends the preparation status after 15 s without a registration', async () => {
    globalThis.navigator.serviceWorker.register.mockImplementation(() => new Promise(() => {}))
    globalThis.navigator.serviceWorker.ready = new Promise(() => {})
    globalThis.navigator.serviceWorker.getRegistration.mockResolvedValue(undefined)

    await initApp(container)
    expect(statusText()).toBe('Wird vorbereitet …')

    await vi.advanceTimersByTimeAsync(15000)

    expect(lastStatusBar().className).toContain('failed')
    expect(statusText()).toBe('Offline mode could not be set up.')
  })

  it('keeps the preparation status while an installation is running', async () => {
    globalThis.navigator.serviceWorker.register.mockImplementation(() => new Promise(() => {}))
    globalThis.navigator.serviceWorker.ready = new Promise(() => {})
    globalThis.navigator.serviceWorker.getRegistration.mockResolvedValue({
      installing: { state: 'installing' },
    })

    await initApp(container)

    await vi.advanceTimersByTimeAsync(15000)
    expect(lastStatusBar().className).toContain('pending')
    expect(statusText()).toBe('Wird vorbereitet …')

    // The check re-arms instead of failing while the install is alive.
    await vi.advanceTimersByTimeAsync(15000)
    expect(lastStatusBar().className).toContain('pending')
  })

  it('retry resets the status and starts the registration again', async () => {
    const register = globalThis.navigator.serviceWorker.register
    register.mockRejectedValueOnce(new Error('blocked'))
    register.mockImplementation(() => new Promise(() => {}))
    globalThis.navigator.serviceWorker.ready = new Promise(() => {})
    globalThis.navigator.serviceWorker.getRegistration.mockResolvedValue(undefined)

    await initApp(container)
    await vi.waitFor(() => expect(lastStatusBar().className).toContain('failed'))
    expect(register).toHaveBeenCalledTimes(1)

    statusRetry().listeners.click[0]()

    expect(register).toHaveBeenCalledTimes(2)
    expect(lastStatusBar().className).toContain('pending')
    expect(statusText()).toBe('Wird vorbereitet …')
    expect(statusRetry().hidden).toBe(true)
  })

  it('keeps the same status node across a screen change', async () => {
    await initApp(container)
    await vi.waitFor(() => expect(statusText()).toBe('Offline-fähig'))
    const first = lastStatusBar()

    await capturedSetupViewProps.onOpenSessions()
    await vi.waitFor(() => expect(capturedSessionsViewProps).not.toBeNull())

    expect(lastStatusBar()).toBe(first)
    expect(statusBars().every((node) => node === first)).toBe(true)
  })

  it('writes the status text only when the state changes', async () => {
    await initApp(container)
    await vi.waitFor(() => expect(statusText()).toBe('Offline-fähig'))

    const text = statusPart(lastStatusBar(), 'status-bar-text')
    let writes = 0
    let value = text.textContent
    Object.defineProperty(text, 'textContent', {
      configurable: true,
      get: () => value,
      set: (next) => {
        writes += 1
        value = next
      },
    })

    await capturedSetupViewProps.onOpenSessions()
    await vi.waitFor(() => expect(capturedSessionsViewProps).not.toBeNull())

    expect(writes).toBe(0)
    expect(value).toBe('Offline-fähig')
  })

  it('renders a sync error as a calm, dismissible alert banner', async () => {
    // No pending records, so the startup auto-sync stays out of the way.
    clubsRepo.getAllClubs.mockResolvedValue([
      { id: 'club-1', name: 'SW', minDistance: 60, maxDistance: 110, unit: 'yd', syncStatus: 'synced' },
    ])
    settingsRepo.getSettings.mockResolvedValue({
      unit: 'yd',
      thresholdMode: 'absolute',
      threshold: 5,
      thresholdUnit: 'm',
      ttsLang: 'de-DE',
      voiceEnabled: false,
      syncEnabled: true,
      serverUrl: 'https://sync.example.test',
      syncSecret: 's3cret',
    })
    syncService.syncNow.mockResolvedValueOnce({
      status: 'error',
      message: 'Sync refused: check server URL and secret. Data stays local.',
    })

    await initApp(container)
    await capturedSetupViewProps.onOpenConfig()
    await vi.waitFor(() => expect(capturedConfigViewProps).not.toBeNull())

    capturedConfigViewProps.onSyncNow()
    await vi.waitFor(() => expect(errorBanners().length).toBeGreaterThan(0))

    const banner = errorBanners().at(-1)
    expect(banner.className).toBe('error-banner error-banner-sync')
    expect(hasRoleAlert(banner)).toBe(true)
    expect(
      banner.setAttribute.mock.calls.some(([name, value]) => name === 'tabindex' && value === '-1')
    ).toBe(true)
    // An automatic/other-screen failure never steals focus.
    expect(banner.focus).not.toHaveBeenCalled()
    const message = banner.children.find((child) => child.className === 'error-banner-message')
    expect(message.textContent).toBe(
      'Sync refused: check server URL and secret. Data stays local.'
    )
    const actions = banner.children.find((child) => child.className === 'error-banner-actions')
    const ids = actions.children.map((child) => child.id)
    expect(ids).toEqual(['error-banner-retry', 'error-banner-dismiss'])
    expect(actions.children[0].textContent).toBe('Erneut synchronisieren')
    expect(actions.children[1].textContent).toBe('Schließen')
    expect(
      actions.children[1].setAttribute.mock.calls.some(
        ([name, value]) => name === 'aria-label' && value === 'Hinweis schließen'
      )
    ).toBe(true)
  })

  it('focuses a manual sync failure banner in view and returns focus to the trigger on dismiss', async () => {
    clubsRepo.getAllClubs.mockResolvedValue([
      { id: 'club-1', name: 'SW', minDistance: 60, maxDistance: 110, unit: 'yd', syncStatus: 'synced' },
    ])
    settingsRepo.getSettings.mockResolvedValue({
      unit: 'yd',
      thresholdMode: 'absolute',
      threshold: 5,
      thresholdUnit: 'm',
      ttsLang: 'de-DE',
      voiceEnabled: false,
      syncEnabled: true,
      serverUrl: 'https://sync.example.test',
      syncSecret: 's3cret',
      authMode: 'single',
    })
    syncService.syncNow.mockResolvedValue({
      status: 'error',
      message: 'Sync refused: check server URL and secret. Data stays local.',
    })

    await initApp(container)
    await capturedSetupViewProps.onOpenConfig()
    await vi.waitFor(() => expect(capturedConfigViewProps).not.toBeNull())
    await capturedConfigViewProps.onNavigate('sync')
    await vi.waitFor(() => expect(capturedConfigViewProps.screen).toBe('sync'))

    capturedConfigViewProps.onSyncNow()
    await vi.waitFor(() => expect(errorBanners().length).toBeGreaterThan(0))

    const banner = errorBanners().at(-1)
    expect(banner.className).toContain('error-banner-sync')
    expect(banner.scrollIntoView).toHaveBeenCalledWith({ block: 'center' })
    expect(banner.focus).toHaveBeenCalledWith({ preventScroll: true })
    expect(globalThis.document.activeElement).toBe(banner)

    const trigger = { disabled: false, focus: vi.fn() }
    container.querySelector = vi.fn((selector) => (selector === '#sync-now' ? trigger : null))
    const actions = banner.children.find((child) => child.className === 'error-banner-actions')
    const dismiss = actions.children.find((child) => child.id === 'error-banner-dismiss')
    dismiss.listeners.click[0]()

    expect(trigger.focus).toHaveBeenCalledWith({ preventScroll: true })
  })

  it('keeps one banner node for the same error and lets a new one reappear', async () => {
    clubsRepo.getAllClubs.mockResolvedValue([
      { id: 'club-1', name: 'SW', minDistance: 60, maxDistance: 110, unit: 'yd', syncStatus: 'synced' },
    ])
    settingsRepo.getSettings.mockResolvedValue({
      unit: 'yd',
      thresholdMode: 'absolute',
      threshold: 5,
      thresholdUnit: 'm',
      ttsLang: 'de-DE',
      voiceEnabled: false,
      syncEnabled: true,
      serverUrl: 'https://sync.example.test',
      syncSecret: 's3cret',
    })
    syncService.syncNow.mockResolvedValue({
      status: 'error',
      message: 'Sync refused: check server URL and secret. Data stays local.',
    })

    await initApp(container)
    await capturedSetupViewProps.onOpenConfig()
    await vi.waitFor(() => expect(capturedConfigViewProps).not.toBeNull())

    capturedConfigViewProps.onSyncNow()
    await vi.waitFor(() => expect(errorBanners().length).toBeGreaterThan(0))
    const first = errorBanners().at(-1)

    // A screen change without a status change keeps the banner node.
    const before = errorBanners().length
    await capturedConfigViewProps.onBack()
    await vi.waitFor(() => expect(capturedSetupViewProps).not.toBeNull())
    expect(errorBanners().length).toBe(before + 1)
    expect(errorBanners().every((node) => node === first)).toBe(true)

    // Dismiss hides exactly this occurrence; an unrelated render stays quiet.
    const actions = first.children.find((child) => child.className === 'error-banner-actions')
    const dismiss = actions.children.find((child) => child.id === 'error-banner-dismiss')
    dismiss.listeners.click[0]()
    expect(errorBanners().every((node) => node === first)).toBe(true)

    await capturedSetupViewProps.onOpenSessions()
    await vi.waitFor(() => expect(capturedSessionsViewProps).not.toBeNull())
    expect(errorBanners().every((node) => node === first)).toBe(true)

    // A new occurrence (same wording) is a new alert node.
    await capturedSetupViewProps.onOpenConfig()
    await vi.waitFor(() => expect(capturedConfigViewProps).not.toBeNull())
    capturedConfigViewProps.onSyncNow()
    await vi.waitFor(() => expect(errorBanners().at(-1)).not.toBe(first))
  })

  it('keeps the danger surface for data errors', async () => {
    // The start loads the setup once; the sessions route is the failing load.
    sessionsRepo.getAllSessions
      .mockResolvedValueOnce([])
      .mockRejectedValueOnce(new Error('Daten nicht lesbar'))

    await initApp(container)
    await capturedSetupViewProps.onOpenSessions()
    await vi.waitFor(() => expect(errorBanners().length).toBeGreaterThan(0))

    const banner = errorBanners().at(-1)
    expect(banner.className).toBe('error-banner')
    expect(banner.textContent).toBe('Daten nicht lesbar')
    expect(hasRoleAlert(banner)).toBe(true)
  })

  it('focuses the English alert banner instead of BODY after a failed model download', async () => {
    await initApp(container)
    await capturedSetupViewProps.onOpenConfig()
    await vi.waitFor(() => expect(capturedConfigViewProps).not.toBeNull())
    await capturedConfigViewProps.onNavigate('voice')
    await vi.waitFor(() => {
      if (capturedConfigViewProps.screen !== 'voice') throw new Error('voice screen not rendered yet')
    })

    globalThis.document.activeElement = { tagName: 'BODY' }
    const focusedBanner = {
      focus: vi.fn(() => {
        globalThis.document.activeElement = focusedBanner
      }),
      scrollIntoView: vi.fn(),
    }
    container.querySelector = vi.fn((selector) =>
      selector === '.error-banner' ? focusedBanner : null
    )
    asr.downloadVoiceModel.mockResolvedValueOnce({ success: false })

    await capturedConfigViewProps.onDownloadVoiceModel('vosk-model-small-en-us-0.15')

    const banner = errorBanners().at(-1)
    expect(banner.className).toBe('error-banner')
    expect(hasRoleAlert(banner)).toBe(true)
    expect(
      banner.setAttribute.mock.calls.some(
        ([name, value]) => name === 'tabindex' && value === '-1'
      )
    ).toBe(true)
    expect(banner.textContent).toBe(
      'The speech model could not be downloaded. Check the connection and try again.'
    )
    expect(focusedBanner.focus).toHaveBeenCalledWith({ preventScroll: true })
    expect(focusedBanner.scrollIntoView).toHaveBeenCalledWith({ block: 'nearest' })
    expect(globalThis.document.activeElement).toBe(focusedBanner)
    expect(globalThis.document.activeElement.tagName).not.toBe('BODY')
    // The partial download marker is cleared again after the failure.
    expect(capturedConfigViewProps.voiceDownloads).toEqual({})
  })

  it('starts continuous voice capture when a session starts', async () => {
    await initApp(container)
    await startSession()

    expect(continuousCaptureOptions.length).toBe(1)
    expect(continuousCaptureActive).toBe(true)
  })

  it('shows a voice start failure as a banner and never as listening', async () => {
    await initApp(container)
    await startSession()

    const message =
      'Spracheingabe nicht verfügbar: Das Sprachmodell wurde nicht gestartet. Bitte die Seite neu laden; wenn das nicht hilft, die App aktualisieren. Die Zifferntastatur funktioniert weiter.'
    continuousCaptureOptions[0].onError(new Error(message))

    await vi.waitFor(() => expect(errorBanners().length).toBeGreaterThan(0))
    const banner = errorBanners().at(-1)
    expect(banner.textContent).toBe(message)
    expect(hasRoleAlert(banner)).toBe(true)

    // The session view was re-rendered with the error state, never listening.
    expect(capturedSessionViewProps.voiceState).toBe('error')
    expect(capturedSessionViewProps.voiceEnabled).toBe(true)
  })

  it('does not load the speech runtime while voice is disabled', async () => {
    settingsRepo.getSettings.mockResolvedValue({
      unit: 'yd',
      thresholdMode: 'absolute',
      threshold: 5,
      thresholdUnit: 'm',
      ttsLang: 'de-DE',
      voiceEnabled: false,
    })

    await initApp(container)

    expect(loadVoiceRuntime).not.toHaveBeenCalled()
  })

  it('warms the speech runtime once at startup when voice is enabled', async () => {
    await initApp(container)

    // Startup warm-up and the model download share the same memoised import.
    expect(loadVoiceRuntime).toHaveBeenCalled()
    expect(await loadVoiceRuntime()).toBe(mockVoiceRuntime)
    expect(mockVoiceRuntime.prepareVoiceModel).toHaveBeenCalledTimes(1)
  })

  it('reports a missing model with a localized shortcut and never prepares a model', async () => {
    globalThis.window.__E2E_VOICE_MOCK__ = true
    globalThis.window.__E2E_VOICE_MODELS__ = []

    await initApp(container)
    await startSession()

    // No implicit model preparation/download for an empty model list.
    expect(mockVoiceRuntime.prepareVoiceModel).not.toHaveBeenCalled()

    const banner = errorBanners().at(-1)
    expect(banner.className).toBe('error-banner')
    const message = banner.children.find((child) => child.className === 'error-banner-message')
    // Error text is always English, even in the German UI.
    expect(message.textContent).toBe(
      'No speech model is loaded. Download a model in the voice settings to use voice input.'
    )
    const actions = banner.children.find((child) => child.className === 'error-banner-actions')
    const shortcut = actions.children.find((child) => child.id === 'error-banner-voice-settings')
    expect(shortcut.textContent).toBe('Zu den Sprachmodellen')

    shortcut.listeners.click[0]()
    await vi.waitFor(() => {
      if (capturedConfigViewProps?.screen !== 'voice') throw new Error('not on the voice screen yet')
    })
  })

  it('speaks German announcements with a German voice tag in the German UI', async () => {
    await initApp(container)
    await startSession()
    const utterance = globalThis.speechSynthesis._utterances[0]
    expect(utterance.text).toBe('80 Yards')
    expect(utterance.lang).toBe('de-DE')
  })

  it('speaks English announcements with an English voice in the English UI', async () => {
    settingsRepo.getSettings.mockImplementation(() =>
      Promise.resolve({
        unit: 'yd',
        thresholdMode: 'absolute',
        threshold: 5,
        thresholdUnit: 'm',
        language: 'en',
        voiceModels: ['vosk-model-small-de-0.15'],
        voiceEnabled: true,
      })
    )
    globalThis.speechSynthesis.getVoices.mockReturnValue([{ lang: 'en-US', name: 'English' }])

    await initApp(container)
    await startSession()

    const utterance = globalThis.speechSynthesis._utterances[0]
    expect(utterance.text).toBe('80 yards')
    expect(utterance.lang).toBe('en-US')
    expect(utterance.voice).toEqual({ lang: 'en-US', name: 'English' })
  })

  it('announces the target before it waits for the speech runtime', async () => {
    await initApp(container)

    // The next runtime load hangs: the session start must neither wait for it
    // before the TTS announcement nor before creating the session.
    let resolveRuntime = null
    loadVoiceRuntime.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveRuntime = () => resolve(mockVoiceRuntime)
        })
    )

    capturedSetupViewProps.onStartSession({ clubId: 'club-1', rangeMin: 60, rangeMax: 110, mode: 'carry' })
    await vi.waitFor(() => {
      if (capturedSessionViewProps === null) throw new Error('session view not rendered yet')
    })

    expect(globalThis.speechSynthesis.speak).toHaveBeenCalled()
    expect(globalThis.speechSynthesis._utterances[0].text).toBe('80 Yards')
    expect(continuousCaptureOptions).toHaveLength(0)

    resolveRuntime()
    await vi.waitFor(() => expect(continuousCaptureOptions).toHaveLength(1))
    expect(continuousCaptureActive).toBe(true)
  })

  it('pre-fills the card from the last completed session', async () => {
    mockSessions.push(
      {
        id: 'session-old',
        clubId: 'club-1',
        clubName: 'SW',
        mode: 'carry',
        rangeMin: 60,
        rangeMax: 110,
        unit: 'yd',
        toleranceMode: 'absolute',
        tolerance: 5,
        toleranceUnit: 'yd',
        startedAt: '2026-11-20T10:00:00.000Z',
        endedAt: '2026-11-20T10:30:00.000Z',
      },
      {
        id: 'session-new',
        clubId: 'club-1',
        clubName: 'SW',
        mode: 'total',
        rangeMin: 130,
        rangeMax: 145,
        unit: 'yd',
        toleranceMode: 'absolute',
        tolerance: 8,
        toleranceUnit: 'yd',
        startedAt: '2026-11-27T10:00:00.000Z',
        endedAt: '2026-11-27T10:30:00.000Z',
      }
    )

    await initApp(container)

    // Club, mode and tolerance come from the session; the range comes from the
    // club's current configuration (the session's 130–145 is history).
    expect(capturedSetupViewProps.setup).toMatchObject({
      clubId: 'club-1',
      rangeMin: 60,
      rangeMax: 110,
      mode: 'total',
      toleranceMode: 'absolute',
      tolerance: 8,
      origin: 'last-session',
    })
  })

  it('falls back to the club of the most recent open session', async () => {
    clubsRepo.getAllClubs.mockResolvedValueOnce([
      { id: 'club-1', name: 'SW', minDistance: 60, maxDistance: 110, unit: 'yd' },
      { id: 'club-2', name: 'PW', minDistance: 90, maxDistance: 120, unit: 'yd' },
    ])
    mockSessions.push({
      id: 'session-open',
      clubId: 'club-2',
      clubName: 'PW',
      mode: 'total',
      rangeMin: 90,
      rangeMax: 120,
      unit: 'yd',
      startedAt: '2026-11-27T10:00:00.000Z',
      endedAt: null,
    })

    await initApp(container)

    expect(capturedSetupViewProps.setup).toMatchObject({
      clubId: 'club-2',
      rangeMin: 90,
      rangeMax: 120,
      mode: 'carry',
      origin: 'club',
    })
  })

  it('falls back to the first club when the last session club was deleted', async () => {
    mockSessions.push({
      id: 'session-old',
      clubId: 'club-deleted',
      clubName: 'Altes Eisen',
      mode: 'total',
      rangeMin: 30,
      rangeMax: 40,
      unit: 'yd',
      toleranceMode: 'absolute',
      tolerance: 4,
      toleranceUnit: 'yd',
      startedAt: '2026-11-27T10:00:00.000Z',
      endedAt: '2026-11-27T10:30:00.000Z',
    })

    await initApp(container)

    expect(capturedSetupViewProps.setup).toMatchObject({
      clubId: 'club-1',
      rangeMin: 60,
      rangeMax: 110,
      origin: 'club',
    })
  })

  it('creates exactly one session when the primary action is tapped twice', async () => {
    await initApp(container)
    const payload = { clubId: 'club-1', rangeMin: 60, rangeMax: 110, mode: 'carry' }
    const onStartSession = capturedSetupViewProps.onStartSession

    onStartSession(payload)
    // The action is already in its starting state and a second tap must be a
    // no-op (spec: "Start ist gegen Doppeltipp geschützt").
    expect(capturedSetupViewProps.starting).toBe(true)
    onStartSession(payload)

    await vi.waitFor(() => {
      if (capturedSessionViewProps === null) throw new Error('session view not rendered yet')
    })
    expect(sessionsRepo.createSession).toHaveBeenCalledTimes(1)
    expect(mockSessions).toHaveLength(1)
  })

  it('stores the settings threshold converted exactly into the session unit', async () => {
    await initApp(container)
    capturedSetupViewProps.onStartSession({
      clubId: 'club-1',
      rangeMin: 60,
      rangeMax: 110,
      mode: 'carry',
      toleranceMode: 'absolute',
      tolerance: null,
    })
    await vi.waitFor(() => {
      if (mockSessions.length === 0) throw new Error('session not created yet')
    })

    // 5 m default in a yard session: 5 / 0.9144, not the rounded 5 yd.
    expect(mockSessions[0].toleranceMode).toBe('absolute')
    expect(mockSessions[0].toleranceUnit).toBe('yd')
    expect(mockSessions[0].tolerance).toBeCloseTo(5 / 0.9144, 10)
  })

  it('stores a setup override only on the session', async () => {
    await initApp(container)
    capturedSetupViewProps.onStartSession({
      clubId: 'club-1',
      rangeMin: 60,
      rangeMax: 110,
      mode: 'carry',
      toleranceMode: 'percent',
      tolerance: 12,
    })
    await vi.waitFor(() => {
      if (mockSessions.length === 0) throw new Error('session not created yet')
    })

    expect(mockSessions[0].toleranceMode).toBe('percent')
    expect(mockSessions[0].tolerance).toBe(12)
    expect(mockSessions[0].toleranceUnit).toBe('yd')
    // Settings are untouched by the session override; only the one-time
    // language detection may have been persisted at start.
    expect(
      settingsRepo.updateSettings.mock.calls.filter(([updates]) => !('language' in updates))
    ).toHaveLength(0)
  })

  it('transitions to confirming-countdown on voice result and starts countdown after the announcement', async () => {
    await initApp(container)
    await startSession()

    continuousCaptureOptions[0].onResult({ value: 73, transcript: 'dreiundsiebzig' })

    await vi.waitFor(() => capturedSessionViewProps?.machine?.state === 'confirming-countdown')
    expect(capturedSessionViewProps.machine.context.inputValue).toBe('73')
    // The countdown starts only once the value announcement has finished.
    await vi.waitFor(() => capturedSessionViewProps.countdownRemaining > 0)
  })

  it('does not start the countdown (or save the shot) while the announcement is still speaking', async () => {
    await initApp(container)
    await startSession()

    // Keep the value announcement hanging (like a long number being spoken).
    globalThis.speechSynthesis.speak.mockImplementationOnce(() => {})

    continuousCaptureOptions[0].onResult({ value: 73, transcript: 'dreiundsiebzig' })
    await vi.waitFor(() => capturedSessionViewProps?.machine?.state === 'confirming-countdown')

    // Countdown has not started yet while TTS is still speaking.
    expect(capturedSessionViewProps.countdownRemaining).toBe(0)

    // Even after 5.6 s nothing is saved yet: the watchdog ended the hanging
    // announcement at 3.5 s, so the 5 s countdown has only run ~2.1 s.
    await vi.advanceTimersByTimeAsync(5000)
    expect(mockShots).toHaveLength(0)
    expect(capturedSessionViewProps?.machine?.state).toBe('confirming-countdown')

    // Advance past the watchdog's finish into the running countdown.
    await vi.advanceTimersByTimeAsync(600)
    await vi.waitFor(() => capturedSessionViewProps.countdownRemaining > 0)

    // After the full 5 s countdown the shot is saved.
    await vi.advanceTimersByTimeAsync(5100)
    await vi.waitFor(() => capturedSessionViewProps?.machine?.state === 'awaiting-result')
    expect(mockShots).toHaveLength(1)
    expect(mockShots[0].actualDistance).toBe(73)
  })

  it('accepts a spoken correction during the countdown, announces it and restarts the countdown', async () => {
    await initApp(container)
    await startSession()

    continuousCaptureOptions[0].onResult({ value: 73, transcript: 'dreiundsiebzig' })
    await vi.waitFor(() => capturedSessionViewProps?.machine?.state === 'confirming-countdown')
    await vi.waitFor(() => capturedSessionViewProps.countdownRemaining > 0)
    await vi.waitFor(() => continuousCaptureOptions.length === 2)

    // User corrects during the countdown by saying "85".
    continuousCaptureOptions[1].onResult({ value: 85, transcript: 'fünfundachtzig' })
    await vi.waitFor(() => capturedSessionViewProps?.machine?.context?.inputValue === '85')

    // The correction is announced …
    const spoken = globalThis.speechSynthesis.speak.mock.calls.map((call) => call[0].text)
    expect(spoken).toContain('85 Yards')
    // … and the countdown restarts only after the announcement finished.
    await vi.waitFor(() => capturedSessionViewProps.countdownRemaining > 0)

    // Nothing saved yet – the old 73 timer must have been cleared.
    expect(mockShots).toHaveLength(0)

    // After the full 5 s the corrected value is saved.
    await vi.advanceTimersByTimeAsync(5100)
    await vi.waitFor(() => capturedSessionViewProps?.machine?.state === 'awaiting-result')
    expect(mockShots).toHaveLength(1)
    expect(mockShots[0].actualDistance).toBe(85)
  })

  it('does not cut off a long announcement (TTS still speaking) and accepts a spoken correction afterwards', async () => {
    await initApp(container)
    await startSession()

    // Simulate a long number being spoken: onend never fires, but
    // speechSynthesis.speaking stays true for a while (like on iOS).
    globalThis.speechSynthesis.speak.mockImplementationOnce(() => {})
    globalThis.speechSynthesis.speaking = true

    continuousCaptureOptions[0].onResult({ value: 112, transcript: 'hundertzwölf' })
    await vi.waitFor(() => capturedSessionViewProps?.machine?.state === 'confirming-countdown')

    // The watchdog fires at 3.5 s but TTS is still speaking: the
    // announcement must NOT be cut off, no countdown may start yet.
    await vi.advanceTimersByTimeAsync(3500)
    expect(capturedSessionViewProps.countdownRemaining).toBe(0)
    expect(mockShots).toHaveLength(0)
    expect(capturedSessionViewProps?.machine?.state).toBe('confirming-countdown')

    // TTS finishes speaking (still no onend event) – the re-armed watchdog
    // notices silence and finishes the announcement, starting the countdown.
    globalThis.speechSynthesis.speaking = false
    await vi.advanceTimersByTimeAsync(3500)
    await vi.waitFor(() => capturedSessionViewProps.countdownRemaining > 0)
    await vi.waitFor(() => continuousCaptureOptions.length === 2)
    expect(continuousCaptureActive).toBe(true)

    // Now a spoken correction during the countdown works: 85 replaces 112,
    // is announced and restarts the countdown.
    continuousCaptureOptions[1].onResult({ value: 85, transcript: 'fünfundachtzig' })
    await vi.waitFor(() => capturedSessionViewProps?.machine?.context?.inputValue === '85')
    const spoken = globalThis.speechSynthesis.speak.mock.calls.map((call) => call[0].text)
    expect(spoken).toContain('85 Yards')
    await vi.waitFor(() => capturedSessionViewProps.countdownRemaining > 0)
    expect(mockShots).toHaveLength(0)

    await vi.advanceTimersByTimeAsync(5100)
    await vi.waitFor(() => capturedSessionViewProps?.machine?.state === 'awaiting-result')
    expect(mockShots).toHaveLength(1)
    expect(mockShots[0].actualDistance).toBe(85)
  })

  it('auto-confirms after 5 seconds (countdown starts after the announcement) and saves the shot', async () => {
    await initApp(container)
    await startSession()

    continuousCaptureOptions[0].onResult({ value: 73, transcript: 'dreiundsiebzig' })

    await vi.waitFor(() => capturedSessionViewProps?.machine?.state === 'confirming-countdown')
    // Countdown runs only once the announcement has finished.
    await vi.waitFor(() => capturedSessionViewProps.countdownRemaining > 0)

    // Still not saved after 3 s – the old countdown window would have stored it.
    await vi.advanceTimersByTimeAsync(3100)
    await vi.waitFor(() => capturedSessionViewProps.countdownRemaining > 0)
    expect(mockShots).toHaveLength(0)

    await vi.advanceTimersByTimeAsync(2100)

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

    // The watchdog (3.5 s) ends the hanging announcement, which starts the
    // confirm countdown; the following 5 s then fire the confirm timer, which
    // saves the shot and returns to awaiting-result.
    await vi.advanceTimersByTimeAsync(8600)
    await vi.waitFor(() => capturedSessionViewProps?.machine?.state === 'awaiting-result')

    // isSpeaking must have recovered: a new result is accepted again.
    continuousCaptureOptions[0].onResult({ value: 85, transcript: 'fünfundachtzig' })
    await vi.waitFor(() => capturedSessionViewProps?.machine?.state === 'confirming-countdown')
    expect(capturedSessionViewProps.machine.context.inputValue).toBe('85')
  })

  it('stops the microphone during the value announcement and restarts it afterwards', async () => {
    await initApp(container)
    await startSession()
    expect(continuousCaptureActive).toBe(true)

    // Keep the value announcement hanging so the muted phase is observable.
    globalThis.speechSynthesis.speak.mockImplementationOnce(() => {})

    continuousCaptureOptions[0].onResult({ value: 73, transcript: 'dreiundsiebzig' })
    await vi.waitFor(() => capturedSessionViewProps?.machine?.state === 'confirming-countdown')

    // While TTS is speaking the recorder must be stopped (iOS kills it
    // otherwise when the audio session switches to playback).
    expect(continuousCaptureActive).toBe(false)

    // After the announcement finishes (watchdog at 3.5 s) listening restarts
    // and the confirm countdown starts.
    await vi.advanceTimersByTimeAsync(3600)
    await vi.waitFor(() => continuousCaptureOptions.length === 2)
    expect(continuousCaptureActive).toBe(true)
    await vi.waitFor(() => capturedSessionViewProps.countdownRemaining > 0)
  })

  it('announces the next target after auto-confirm with the mic stopped, then restarts listening', async () => {
    await initApp(container)
    await startSession()

    continuousCaptureOptions[0].onResult({ value: 73, transcript: 'dreiundsiebzig' })
    await vi.waitFor(() => capturedSessionViewProps?.machine?.state === 'confirming-countdown')
    // Wait until the value announcement finished, capture restarted and the
    // countdown has started.
    await vi.waitFor(() => continuousCaptureOptions.length === 2)
    await vi.waitFor(() => capturedSessionViewProps.countdownRemaining > 0)

    await vi.advanceTimersByTimeAsync(5100)
    await vi.waitFor(() => capturedSessionViewProps?.machine?.state === 'awaiting-result')

    // Session-start target, recognized value, next target – all spoken.
    const spoken = globalThis.speechSynthesis.speak.mock.calls.map((call) => call[0].text)
    expect(spoken).toEqual(['80 Yards', '73 Yards', '80 Yards'])
    // Listening for the next shot is active again.
    await vi.waitFor(() => continuousCaptureOptions.length === 3)
    expect(continuousCaptureActive).toBe(true)
  })

  it('restarts listening when the user corrects a shot after the capture died', async () => {
    await initApp(container)
    await startSession()

    continuousCaptureOptions[0].onResult({ value: 73, transcript: 'dreiundsiebzig' })
    await vi.waitFor(() => capturedSessionViewProps?.machine?.state === 'confirming-countdown')
    await vi.waitFor(() => continuousCaptureOptions.length === 2)

    // Simulate the recorder having died (e.g. killed by the audio session).
    continuousCaptureActive = false

    capturedSessionViewProps.onCorrectShot()
    await vi.waitFor(() => capturedSessionViewProps?.machine?.state === 'awaiting-result')
    await vi.waitFor(() => continuousCaptureOptions.length === 3)
    expect(continuousCaptureActive).toBe(true)
  })

  it('plays a confirmation tone on auto-confirm', async () => {
    await initApp(container)
    await startSession()

    continuousCaptureOptions[0].onResult({ value: 73, transcript: 'dreiundsiebzig' })

    await vi.waitFor(() => capturedSessionViewProps?.machine?.state === 'confirming-countdown')
    await vi.waitFor(() => capturedSessionViewProps.countdownRemaining > 0)

    await vi.advanceTimersByTimeAsync(5100)

    await vi.waitFor(() => capturedSessionViewProps?.machine?.state === 'awaiting-result')
    expect(globalThis.AudioContext).toHaveBeenCalled()
  })

  /** Saves one shot through the manual input + countdown. Target is mocked to 80. */
  async function saveShot(value) {
    capturedSessionViewProps.onInputValue(String(value))
    await vi.waitFor(() => capturedSessionViewProps?.machine?.state === 'confirming-countdown')
    await vi.waitFor(() => capturedSessionViewProps.countdownRemaining > 0)
    await vi.advanceTimersByTimeAsync(5100)
    await vi.waitFor(() => capturedSessionViewProps?.machine?.state === 'awaiting-result')
  }

  it('keeps no verdict or undo offer before the first shot or in the countdown', async () => {
    await initApp(container)
    await startSession()

    expect(capturedSessionViewProps.lastSavedShot).toBeNull()
    expect(capturedSessionViewProps.lastShotVerdict).toBeNull()

    capturedSessionViewProps.onInputValue('73')
    await vi.waitFor(() => capturedSessionViewProps?.machine?.state === 'confirming-countdown')
    expect(capturedSessionViewProps.lastSavedShot).toBeNull()
    expect(capturedSessionViewProps.lastShotVerdict).toBeNull()
  })

  it('shows an exact verdict for the saved shot until the next shot starts', async () => {
    await initApp(container)
    await startSession()
    await saveShot(73)

    expect(capturedSessionViewProps.lastSavedShot.actualDistance).toBe(73)
    expect(capturedSessionViewProps.lastShotVerdict).toEqual({
      within: true,
      text: '✓ Innerhalb · 7 yd',
    })

    // A new shot starts: the verdict of the previous one belongs to the loop no
    // longer, and the countdown must never show it.
    capturedSessionViewProps.onInputValue('85')
    await vi.waitFor(() => capturedSessionViewProps?.machine?.state === 'confirming-countdown')
    expect(capturedSessionViewProps.lastSavedShot).toBeNull()
    expect(capturedSessionViewProps.lastShotVerdict).toBeNull()
  })

  it('uses the same tolerance decision as the summary for the verdict copy', async () => {
    await initApp(container)
    await startSession()

    statsLogic.isWithinTolerance.mockReturnValueOnce(false)
    await saveShot(70)

    expect(capturedSessionViewProps.lastShotVerdict).toEqual({
      within: false,
      text: '– 10 yd daneben',
    })
  })

  it('undoes exactly the last saved shot, restores its target and announces it again', async () => {
    await initApp(container)
    await startSession()
    expect(navigation.location.hash).toMatch(/^#\/session\//)

    await saveShot(73)
    await saveShot(85)
    expect(mockShots).toHaveLength(2)
    const lastShot = mockShots[1]

    await capturedSessionViewProps.onUndoShot()
    expect(mockShots).toHaveLength(1)
    expect(mockShots[0].actualDistance).toBe(73)

    // Machine back on the deleted shot's target/value, session still open.
    expect(capturedSessionViewProps.machine.state).toBe('awaiting-result')
    expect(capturedSessionViewProps.machine.context.targetDistance).toBe(lastShot.targetDistance)
    expect(capturedSessionViewProps.sessionShots).toHaveLength(1)
    expect(capturedSessionViewProps.lastSavedShot).toBeNull()
    expect(capturedSessionViewProps.lastShotVerdict).toBeNull()
    expect(navigation.location.hash).toMatch(/^#\/session\//)

    // The restored target is announced again; no new target was drawn.
    await vi.waitFor(() => {
      const spoken = globalThis.speechSynthesis.speak.mock.calls.map((call) => call[0].text)
      if (spoken.at(-1) !== `${lastShot.targetDistance} Yards`) throw new Error('target not re-announced')
    })
  })

  it('ends the session and stops voice capture', async () => {
    await initApp(container)
    await startSession()

    expect(continuousCaptureActive).toBe(true)

    await capturedSessionViewProps.onEndSession()

    await vi.waitFor(() => capturedStatsViewProps !== null)
    expect(continuousCaptureActive).toBe(false)
  })

  it('discards the pending draft when the session ends before it is confirmed', async () => {
    await initApp(container)
    await startSession()

    capturedSessionViewProps.onInputValue('88')
    await vi.waitFor(
      () => capturedSessionViewProps?.machine?.state === 'confirming-countdown'
    )

    await capturedSessionViewProps.onEndSession()

    await vi.waitFor(() => capturedStatsViewProps !== null)
    // The draft never became a shot: ending stops the countdown and capture.
    expect(mockShots).toHaveLength(0)
    expect(continuousCaptureActive).toBe(false)
  })

  it('lets manual input override a voice value and restarts the countdown after the new announcement', async () => {
    await initApp(container)
    await startSession()

    continuousCaptureOptions[0].onResult({ value: 73, transcript: 'dreiundsiebzig' })
    await vi.waitFor(() => capturedSessionViewProps?.machine?.state === 'confirming-countdown')
    // Wait until the voice value's announcement finished and the countdown ran.
    await vi.waitFor(() => capturedSessionViewProps.countdownRemaining > 0)

    // Advance partially through the countdown.
    await vi.advanceTimersByTimeAsync(3000)

    capturedSessionViewProps.onInputValue('88')
    await vi.waitFor(() => capturedSessionViewProps?.machine?.context?.inputValue === '88')
    // The countdown restarts only after the new announcement finished.
    await vi.waitFor(() => capturedSessionViewProps.countdownRemaining > 0)

    // The old timer should have been cleared; advancing another 2.5 s would
    // exactly pass the old 5 s confirm point and triggered the old timer if
    // it was not reset.
    await vi.advanceTimersByTimeAsync(2500)
    expect(mockShots).toHaveLength(0)

    // After the full 5 s from the manual input the shot is saved with 88.
    await vi.advanceTimersByTimeAsync(2600)
    expect(mockShots).toHaveLength(1)
    expect(mockShots[0].actualDistance).toBe(88)
  })

  /** Starts a session, records one shot (73) and ends it into the summary. */
  async function endSessionWithOneShot() {
    await initApp(container)
    await startSession()

    continuousCaptureOptions[0].onResult({ value: 73, transcript: 'dreiundsiebzig' })
    await vi.waitFor(() => capturedSessionViewProps?.machine?.state === 'confirming-countdown')
    await vi.waitFor(() => capturedSessionViewProps.countdownRemaining > 0)
    await vi.advanceTimersByTimeAsync(5100)
    await vi.waitFor(() => capturedSessionViewProps?.machine?.state === 'awaiting-result')

    await capturedSessionViewProps.onEndSession()
    await vi.waitFor(() => capturedStatsViewProps !== null)
  }

  it('updates a shot from the stats view and refreshes stats', async () => {
    const { updateShot } = await import('../repos/shotsRepo.js')
    await initApp(container)
    await startSession()

    continuousCaptureOptions[0].onResult({ value: 73, transcript: 'dreiundsiebzig' })
    await vi.waitFor(() => capturedSessionViewProps?.machine?.state === 'confirming-countdown')
    await vi.waitFor(() => capturedSessionViewProps.countdownRemaining > 0)
    await vi.advanceTimersByTimeAsync(5100)
    await vi.waitFor(() => capturedSessionViewProps?.machine?.state === 'awaiting-result')

    await capturedSessionViewProps.onEndSession()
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
    await vi.waitFor(() => capturedSessionViewProps?.machine?.state === 'confirming-countdown')
    await vi.waitFor(() => capturedSessionViewProps.countdownRemaining > 0)
    await vi.advanceTimersByTimeAsync(5100)
    await vi.waitFor(() => capturedSessionViewProps?.machine?.state === 'awaiting-result')

    await capturedSessionViewProps.onEndSession()
    await vi.waitFor(() => capturedStatsViewProps !== null)

    capturedStatsViewProps.onDeleteShot('shot-1')
    await vi.waitFor(() => deleteShot.mock.calls.length > 0)
    expect(deleteShot).toHaveBeenCalledWith('shot-1')
  })

  it('keeps a deleted shot as an undo snapshot and focuses the undo action', async () => {
    await endSessionWithOneShot()

    // The real stats view renders the snackbar; the harness asserts that the
    // app focuses exactly that action after the delete.
    const undoButton = { focus: vi.fn() }
    container.querySelector = vi.fn((selector) =>
      selector === '#undo-delete-shot' ? undoButton : null
    )

    capturedStatsViewProps.onDeleteShot('shot-1')
    await vi.waitFor(() => {
      if (capturedStatsViewProps.undoShot === null) throw new Error('undo snapshot missing')
    })

    expect(capturedStatsViewProps.shots).toHaveLength(0)
    expect(capturedStatsViewProps.undoShot.position).toBe(1)
    expect(capturedStatsViewProps.undoShot.shot).toMatchObject({
      id: 'shot-1',
      targetDistance: 80,
      actualDistance: 73,
      unit: 'yd',
    })
    expect(undoButton.focus).toHaveBeenCalled()
  })

  it('restores the deleted shot with the same record and focuses its row action', async () => {
    const { restoreShot } = await import('../repos/shotsRepo.js')
    await endSessionWithOneShot()
    const before = capturedStatsViewProps.shots[0]

    capturedStatsViewProps.onDeleteShot('shot-1')
    await vi.waitFor(() => {
      if (capturedStatsViewProps.undoShot === null) throw new Error('undo snapshot missing')
    })

    const rowAction = { focus: vi.fn() }
    container.querySelectorAll = vi.fn((selector) =>
      selector === '.shot-row'
        ? [{ dataset: { shotId: 'shot-1' }, querySelector: () => rowAction }]
        : []
    )

    capturedStatsViewProps.onUndoDelete()
    await vi.waitFor(() => {
      if (capturedStatsViewProps.shots.length !== 1) throw new Error('shot not restored yet')
    })

    expect(restoreShot).toHaveBeenCalledWith(before)
    expect(capturedStatsViewProps.shots[0]).toMatchObject(before)
    expect(capturedStatsViewProps.undoShot).toBeNull()
    expect(mockShots).toHaveLength(1)
    expect(rowAction.focus).toHaveBeenCalled()
  })

  it('ends the undo window after about five seconds', async () => {
    await endSessionWithOneShot()

    capturedStatsViewProps.onDeleteShot('shot-1')
    await vi.waitFor(() => {
      if (capturedStatsViewProps.undoShot === null) throw new Error('undo snapshot missing')
    })

    await vi.advanceTimersByTimeAsync(5000)
    await vi.waitFor(() => {
      if (capturedStatsViewProps.undoShot !== null) throw new Error('undo window still open')
    })
    expect(mockShots).toHaveLength(0)
  })

  it('stores the club name on each shot so the stats view never shows undefined', async () => {
    await initApp(container)
    await startSession()

    continuousCaptureOptions[0].onResult({ value: 73, transcript: 'dreiundsiebzig' })
    await vi.waitFor(() => capturedSessionViewProps?.machine?.state === 'confirming-countdown')
    await vi.waitFor(() => capturedSessionViewProps.countdownRemaining > 0)
    await vi.advanceTimersByTimeAsync(5100)
    await vi.waitFor(() => capturedSessionViewProps?.machine?.state === 'awaiting-result')

    expect(mockShots).toHaveLength(1)
    expect(mockShots[0].clubId).toBe('club-1')
    expect(mockShots[0].clubName).toBe('SW')

    // The stats view receives shots enriched with the session's club name.
    await capturedSessionViewProps.onEndSession()
    await vi.waitFor(() => capturedStatsViewProps !== null)
    const shotForStats = capturedStatsViewProps.shots[0]
    expect(shotForStats.clubName).toBe('SW')
  })

  it('opens the sessions overview from the setup view and lists sessions with shot counts', async () => {
    await initApp(container)
    await startSession()

    continuousCaptureOptions[0].onResult({ value: 73, transcript: 'dreiundsiebzig' })
    await vi.waitFor(() => capturedSessionViewProps?.machine?.state === 'confirming-countdown')
    await vi.waitFor(() => capturedSessionViewProps.countdownRemaining > 0)
    await vi.advanceTimersByTimeAsync(5100)
    await vi.waitFor(() => capturedSessionViewProps?.machine?.state === 'awaiting-result')

    await capturedSessionViewProps.onEndSession()
    await vi.waitFor(() => capturedStatsViewProps !== null)

    // The summary chevron returns to the setup it came from (the session was
    // ended); from there the header action opens the history hub.
    await capturedStatsViewProps.onBack()
    await capturedSetupViewProps.onOpenSessions()
    await vi.waitFor(() => capturedSessionsViewProps !== null)
    expect(capturedSessionsViewProps.sessions).toHaveLength(1)
    expect(capturedSessionsViewProps.sessions[0].clubName).toBe('SW')
    expect(capturedSessionsViewProps.sessions[0].shotCount).toBe(1)
  })

  it('opens the settings from the sessions overview and returns to the list', async () => {
    mockSessions.push({
      id: 'session-past',
      clubId: 'club-1',
      clubName: 'SW',
      mode: 'carry',
      rangeMin: 60,
      rangeMax: 110,
      unit: 'yd',
      startedAt: '2026-10-30T10:00:00.000Z',
      endedAt: '2026-10-30T10:30:00.000Z',
      toleranceMode: 'absolute',
      tolerance: 5,
      toleranceUnit: 'yd',
    })

    await initApp(container)
    await capturedSetupViewProps.onOpenSessions()
    await vi.waitFor(() => capturedSessionsViewProps !== null)
    expect(capturedSessionsViewProps.historyStats.sessionCount).toBe(1)

    await capturedSessionsViewProps.onOpenConfig()
    await vi.waitFor(() => {
      if (capturedConfigViewProps?.screen !== 'index') throw new Error('config index not rendered yet')
    })

    // The index chevron returns to its origin (the list), not to the setup.
    const sessionsRendersBefore = sessionsView.renderSessionsView.mock.calls.length
    const historyBefore = navigation.history.length
    await capturedConfigViewProps.onBack()
    expect(sessionsView.renderSessionsView.mock.calls.length).toBe(sessionsRendersBefore + 1)
    expect(navigation.location.hash).toBe('#/sessions')
    // Back steps the existing entry instead of pushing a new one.
    expect(navigation.history.length).toBe(historyBefore)
  })

  it('returns from the summary to the sessions list without adding a history entry', async () => {
    const pastSession = {
      id: 'session-past',
      clubId: 'club-1',
      clubName: 'SW',
      mode: 'carry',
      rangeMin: 60,
      rangeMax: 110,
      unit: 'yd',
      startedAt: '2026-10-30T10:00:00.000Z',
      endedAt: '2026-10-30T10:30:00.000Z',
      toleranceMode: 'absolute',
      tolerance: 5,
      toleranceUnit: 'yd',
    }
    mockSessions.push(pastSession)
    mockShots.push({ id: 'shot-old', sessionId: 'session-past', clubId: 'club-1', targetDistance: 80, actualDistance: 78, unit: 'yd', mode: 'carry' })

    await initApp(container)
    await capturedSetupViewProps.onOpenSessions()
    await vi.waitFor(() => capturedSessionsViewProps !== null)

    await capturedSessionsViewProps.onOpenSession(pastSession)
    await vi.waitFor(() => capturedStatsViewProps !== null)

    // The router stack decides: the list is the origin, not the setup.
    const historyBefore = navigation.history.length
    const sessionsRendersBefore = sessionsView.renderSessionsView.mock.calls.length
    await capturedStatsViewProps.onBack()
    await vi.waitFor(() => {
      if (sessionsView.renderSessionsView.mock.calls.length !== sessionsRendersBefore + 1) {
        throw new Error('sessions view not rendered yet')
      }
    })
    expect(navigation.location.hash).toBe('#/sessions')
    expect(navigation.history.length).toBe(historyBefore)
  })

  it('replaces a deep-linked summary with the setup on back', async () => {
    mockSessions.push({
      id: 'session-past',
      clubId: 'club-1',
      clubName: 'SW',
      mode: 'carry',
      rangeMin: 60,
      rangeMax: 110,
      unit: 'yd',
      startedAt: '2026-10-30T10:00:00.000Z',
      endedAt: '2026-10-30T10:30:00.000Z',
      toleranceMode: 'absolute',
      tolerance: 5,
      toleranceUnit: 'yd',
    })
    navigation.location.hash = '#/statistik/session-past'

    await initApp(container)
    expect(navigation.history.length).toBe(1)

    const setupRendersBefore = setupView.renderSetupView.mock.calls.length
    await capturedStatsViewProps.onBack()
    await vi.waitFor(() => {
      if (navigation.location.hash !== '') throw new Error('setup not applied yet')
    })
    await vi.waitFor(() => {
      if (setupView.renderSetupView.mock.calls.length !== setupRendersBefore + 1) {
        throw new Error('setup view not rendered yet')
      }
    })
    // Replace, not push: Back still leaves the app.
    expect(navigation.history.length).toBe(1)
  })

  it('opens a past session from the sessions overview in the stats view', async () => {
    const pastSession = {
      id: 'session-past',
      clubId: 'club-1',
      clubName: 'SW',
      mode: 'carry',
      rangeMin: 60,
      rangeMax: 110,
      unit: 'yd',
      startedAt: '2026-10-30T10:00:00.000Z',
      endedAt: '2026-10-30T10:30:00.000Z',
    }
    mockSessions.push(pastSession)
    mockShots.push({ id: 'shot-old', sessionId: 'session-past', clubId: 'club-1', targetDistance: 80, actualDistance: 78, unit: 'yd', mode: 'carry' })

    await initApp(container)

    await capturedSetupViewProps.onOpenSessions()
    await vi.waitFor(() => capturedSessionsViewProps !== null)
    expect(capturedSessionsViewProps.sessions[0].id).toBe('session-past')
    expect(capturedSessionsViewProps.sessions[0].shotCount).toBe(1)

    await capturedSessionsViewProps.onOpenSession(pastSession)
    await vi.waitFor(() => capturedStatsViewProps !== null)
    expect(capturedStatsViewProps.session.id).toBe('session-past')
    // Old shot without clubName gets the name from the session (no undefined).
    expect(capturedStatsViewProps.shots[0].clubName).toBe('SW')
  })

  it('resumes an open session from the sessions overview instead of opening a review', async () => {
    const openSession = {
      id: 'session-open',
      clubId: 'club-1',
      clubName: 'SW',
      mode: 'carry',
      rangeMin: 60,
      rangeMax: 110,
      unit: 'yd',
      startedAt: '2026-10-31T10:00:00.000Z',
      endedAt: null,
      toleranceMode: 'absolute',
      tolerance: 5,
      toleranceUnit: 'yd',
    }
    mockSessions.push(openSession)

    await initApp(container)
    await capturedSetupViewProps.onOpenSessions()
    await vi.waitFor(() => capturedSessionsViewProps !== null)

    // The hub derives "live" from endedAt and keeps it out of the cards.
    expect(capturedSessionsViewProps.sessions[0].result).toBeNull()
    expect(capturedSessionsViewProps.historyStats.sessionCount).toBe(0)
    expect(capturedSessionsViewProps.historyStats.openSessionCount).toBe(1)

    await capturedSessionsViewProps.onResumeSession(openSession)
    await vi.waitFor(() => {
      if (navigation.location.hash !== '#/session/session-open') {
        throw new Error('live session not opened yet')
      }
    })
    await vi.waitFor(() => capturedSessionViewProps?.machine?.state === 'awaiting-result')

    expect(capturedStatsViewProps).toBeNull()
    expect(capturedSessionViewProps.machine.state).not.toBe('SESSION_ENDED')
    expect(mockSessions[0].endedAt).toBeNull()
  })

  it('opens the club screen from the empty hub when no club exists', async () => {
    clubsRepo.getAllClubs.mockResolvedValueOnce([])

    await initApp(container)
    await capturedSetupViewProps.onOpenSessions()
    await vi.waitFor(() => capturedSessionsViewProps !== null)
    expect(capturedSessionsViewProps.hasClubs).toBe(false)

    await capturedSessionsViewProps.onCreateClub()
    await vi.waitFor(() => {
      if (capturedConfigViewProps?.screen !== 'clubs') throw new Error('club screen not rendered yet')
    })
    expect(navigation.location.hash).toBe('#/einstellungen/schlaeger')
  })

  it('auto-syncs on app open when sync is enabled, online and pending data exists', async () => {
    settingsRepo.getSettings.mockResolvedValue({
      unit: 'yd',
      thresholdMode: 'absolute',
      threshold: 5,
      thresholdUnit: 'm',
      ttsLang: 'de-DE',
      voiceEnabled: false,
      syncEnabled: true,
      serverUrl: 'https://sync.example.test',
    })

    await initApp(container)

    await vi.waitFor(() => expect(syncService.syncNow).toHaveBeenCalledTimes(1))
  })

  it('does not sync on app open when sync is disabled', async () => {
    await initApp(container)
    await vi.advanceTimersByTimeAsync(10)

    expect(syncService.syncNow).not.toHaveBeenCalled()
  })

  it('does not sync on app open while offline', async () => {
    Object.defineProperty(globalThis.navigator, 'onLine', { value: false, configurable: true, writable: true })
    settingsRepo.getSettings.mockResolvedValue({
      unit: 'yd',
      thresholdMode: 'absolute',
      threshold: 5,
      thresholdUnit: 'm',
      ttsLang: 'de-DE',
      voiceEnabled: false,
      syncEnabled: true,
      serverUrl: 'https://sync.example.test',
    })

    await initApp(container)
    await vi.advanceTimersByTimeAsync(10)

    expect(syncService.syncNow).not.toHaveBeenCalled()
  })

  it('triggers a sync when a session ends and sync is enabled', async () => {
    settingsRepo.getSettings.mockResolvedValue({
      unit: 'yd',
      thresholdMode: 'absolute',
      threshold: 5,
      thresholdUnit: 'm',
      ttsLang: 'de-DE',
      voiceEnabled: false,
      syncEnabled: true,
      serverUrl: 'https://sync.example.test',
    })

    await initApp(container)
    await vi.waitFor(() => expect(syncService.syncNow).toHaveBeenCalled())
    await vi.advanceTimersByTimeAsync(10)
    syncService.syncNow.mockClear()

    await startSession()
    await capturedSessionViewProps.onEndSession()

    await vi.waitFor(() => expect(syncService.syncNow).toHaveBeenCalledTimes(1))
  })

  it('exports the displayed session from the stats view', async () => {
    await initApp(container)
    await startSession()

    continuousCaptureOptions[0].onResult({ value: 73, transcript: 'dreiundsiebzig' })
    await vi.waitFor(() => capturedSessionViewProps?.machine?.state === 'confirming-countdown')
    await vi.waitFor(() => capturedSessionViewProps.countdownRemaining > 0)
    await vi.advanceTimersByTimeAsync(5100)
    await vi.waitFor(() => capturedSessionViewProps?.machine?.state === 'awaiting-result')

    await capturedSessionViewProps.onEndSession()
    await vi.waitFor(() => capturedStatsViewProps !== null)

    await capturedStatsViewProps.onExportCsv('session-1')
    expect(csvExportService.exportSessionCsv).toHaveBeenCalledWith('session-1')
  })

  it('keeps the settings form in place when a connection test fails', async () => {
    await initApp(container)
    capturedSetupViewProps.onOpenConfig()
    await vi.waitFor(() => {
      if (capturedConfigViewProps === null) throw new Error('config view not rendered yet')
    })

    // The running view's result and status lines; a full render would replace
    // the whole settings form (and with it the typed server URL).
    const testEl = { textContent: '', classList: { toggle: vi.fn() } }
    const statusEl = { textContent: '', classList: { toggle: vi.fn() } }
    container.querySelector = vi.fn((selector) =>
      selector === '#sync-test-result' ? testEl : selector === '#sync-status' ? statusEl : null
    )
    const rendersBefore = configView.renderConfigView.mock.calls.length
    syncService.testConnection.mockRejectedValueOnce(new Error('Server unreachable.'))

    await capturedConfigViewProps.onTestSyncConnection({
      serverUrl: 'https://typo.example.test',
      syncSecret: '',
    })

    // The failure lands on the existing result line – no view rebuild, so the
    // URL input (and everything else the user typed) stays untouched.
    expect(testEl.textContent).toBe('Server unreachable.')
    expect(testEl.classList.toggle).toHaveBeenCalledWith('error', true)
    expect(statusEl.textContent).toContain('Ausstehend:')
    expect(configView.renderConfigView.mock.calls.length).toBe(rendersBefore)
  })

  it('does not re-render the settings view when the result lines are missing', async () => {
    // The in-place updaters must never fall back to a full render: on the
    // device that fallback rebuilt the form and reverted the typed URL. The
    // settings view always renders #sync-test-result/#sync-status, and a
    // missing node only means the view is not on screen.
    await initApp(container)
    capturedSetupViewProps.onOpenConfig()
    await vi.waitFor(() => {
      if (capturedConfigViewProps === null) throw new Error('config view not rendered yet')
    })
    // The default container mock finds no node for any selector.
    expect(container.querySelector('#sync-test-result')).toBeNull()
    const rendersBefore = configView.renderConfigView.mock.calls.length
    syncService.testConnection.mockRejectedValueOnce(new Error('Server unreachable.'))

    await capturedConfigViewProps.onTestSyncConnection({
      serverUrl: 'https://typo.example.test',
      syncSecret: '',
    })

    expect(configView.renderConfigView.mock.calls.length).toBe(rendersBefore)
  })

  it('probes the server mode on the explicit sync save, so a multi server gates on connect', async () => {
    await initApp(container)
    capturedSetupViewProps.onOpenConfig()
    await vi.waitFor(() => {
      if (capturedConfigViewProps === null) throw new Error('config view not rendered yet')
    })
    authService.probeAuthMode.mockResolvedValueOnce('multi')

    await capturedConfigViewProps.onUpdateSettings({
      serverUrl: 'https://sync.example.test',
      syncEnabled: true,
      syncSecret: '',
      storageMode: 'local-first',
      retentionDays: 30,
    })

    // The first server contact after "Speichern" is the public mode probe: the
    // stored mode flips before any sync could take the secret path.
    await vi.waitFor(() =>
      expect(authService.probeAuthMode).toHaveBeenCalledWith('https://sync.example.test')
    )
    await vi.waitFor(() =>
      expect(settingsRepo.updateSettings).toHaveBeenCalledWith({ authMode: 'multi' })
    )
    expect(syncService.syncNow).not.toHaveBeenCalled()
  })

  it('exports all sessions from the settings view', async () => {
    await initApp(container)

    await capturedSetupViewProps.onOpenConfig()
    await vi.waitFor(() => {
      if (capturedConfigViewProps === null) throw new Error('config view not rendered yet')
    })

    await capturedConfigViewProps.onExportAll()
    expect(csvExportService.exportAllSessionsCsv).toHaveBeenCalledTimes(1)
  })

  it('passes the configured server and secret to the server export from the settings view', async () => {    settingsRepo.getSettings.mockImplementation(() =>
      Promise.resolve({
        unit: 'yd',
        thresholdMode: 'absolute',
        threshold: 5,
        thresholdUnit: 'm',
        ttsLang: 'de-DE',
        voiceEnabled: true,
        serverUrl: 'https://sync.example.test',
        syncEnabled: true,
        syncSecret: 'secret',
      })
    )
    await initApp(container)

    await capturedSetupViewProps.onOpenConfig()
    await vi.waitFor(() => {
      if (capturedConfigViewProps === null) throw new Error('config view not rendered yet')
    })

    await capturedConfigViewProps.onExportServer()
    expect(serverCsvExportService.exportServerCsv).toHaveBeenCalledWith({
      serverUrl: 'https://sync.example.test',
      syncSecret: 'secret',
      authMode: undefined,
      sessionToken: null,
    })
  })

  async function openConfigFromSetup() {
    await initApp(container)
    capturedSetupViewProps.onOpenConfig()
    await vi.waitFor(() => {
      if (capturedConfigViewProps === null) throw new Error('config view not rendered yet')
    })
  }

  it('opens the settings index and goes back to the setup view it came from', async () => {
    await openConfigFromSetup()
    expect(capturedConfigViewProps.screen).toBe('index')
    expect(capturedConfigViewProps.settings).not.toBeNull()

    const setupRendersBefore = setupView.renderSetupView.mock.calls.length
    await capturedConfigViewProps.onBack()

    // Index back returns to the origin (setup), not to another settings screen.
    expect(setupView.renderSetupView.mock.calls.length).toBe(setupRendersBefore + 1)
  })

  it('opens the privacy notice from the settings footer and returns to the index on back', async () => {
    await openConfigFromSetup()

    await capturedConfigViewProps.onOpenPrivacy()
    await vi.waitFor(() => {
      if (navigation.location.hash !== '#/datenschutz') throw new Error('privacy not opened')
      if (capturedPrivacyViewProps === null) throw new Error('privacy view not rendered')
    })
    expect(navigation.history.length).toBe(3)

    await capturedPrivacyViewProps.onBack()
    await vi.waitFor(() => {
      if (navigation.location.hash !== '#/einstellungen') {
        throw new Error('back did not return to the settings index')
      }
    })
    expect(capturedConfigViewProps.screen).toBe('index')
  })

  it('restores the privacy notice from a deep link and back falls back to setup', async () => {
    navigation.location.hash = '#/datenschutz'

    await initApp(container)
    expect(capturedPrivacyViewProps).not.toBeNull()
    expect(navigation.history.length).toBe(1)

    await capturedPrivacyViewProps.onBack()
    await vi.waitFor(() => {
      if (navigation.location.hash !== '') throw new Error('back did not fall back to setup')
      if (capturedSetupViewProps === null) throw new Error('setup view not rendered')
    })
  })

  it('navigates from the index into a sub-screen and back to the index', async () => {
    await openConfigFromSetup()

    await capturedConfigViewProps.onNavigate('unit')
    expect(capturedConfigViewProps.screen).toBe('unit')

    // A sub-screen back always lands on the index, never straight in setup.
    const setupRendersBefore = setupView.renderSetupView.mock.calls.length
    await capturedConfigViewProps.onBack()
    expect(capturedConfigViewProps.screen).toBe('index')
    expect(setupView.renderSetupView.mock.calls.length).toBe(setupRendersBefore)

    await capturedConfigViewProps.onBack()
    expect(setupView.renderSetupView.mock.calls.length).toBe(setupRendersBefore + 1)
  })

  it('remembers the stats view as the settings origin', async () => {
    await initApp(container)
    await startSession()
    await capturedSessionViewProps.onEndSession()
    await vi.waitFor(() => {
      if (capturedStatsViewProps === null) throw new Error('stats view not rendered yet')
    })

    await capturedStatsViewProps.onConfig()
    await vi.waitFor(() => {
      if (capturedConfigViewProps?.screen !== 'index') throw new Error('config index not rendered yet')
    })

    const statsRendersBefore = statsView.renderStatsView.mock.calls.length
    await capturedConfigViewProps.onBack()
    expect(statsView.renderStatsView.mock.calls.length).toBe(statsRendersBefore + 1)
  })

  it('deletes a club and restores it with its original id on undo', async () => {
    await openConfigFromSetup()

    await capturedConfigViewProps.onDeleteClub('club-1')
    expect(clubsRepo.deleteClub).toHaveBeenCalledWith('club-1')
    expect(capturedConfigViewProps.undoClub).toMatchObject({ id: 'club-1', name: 'SW' })

    await capturedConfigViewProps.onUndoDelete()
    expect(clubsRepo.restoreClub).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'club-1', name: 'SW' })
    )
    expect(capturedConfigViewProps.undoClub).toBeNull()
  })

  it('starts on the deep-linked screen without adding a history entry', async () => {
    navigation.location.hash = '#/einstellungen/sync'

    await initApp(container)

    expect(capturedConfigViewProps.screen).toBe('sync')
    expect(navigation.history.length).toBe(1)
    expect(navigation.location.hash).toBe('#/einstellungen/sync')
  })

  it('pushes exactly one history entry per screen change', async () => {
    await initApp(container)
    expect(navigation.history.length).toBe(1)

    await capturedSetupViewProps.onOpenConfig()
    expect(navigation.history.length).toBe(2)
    expect(navigation.location.hash).toBe('#/einstellungen')

    await capturedConfigViewProps.onNavigate('unit')
    expect(navigation.history.length).toBe(3)
    expect(navigation.location.hash).toBe('#/einstellungen/einheit')
  })

  it('replaces the session entry with the summary when the session ends', async () => {
    await initApp(container)
    await startSession()
    expect(navigation.location.hash).toBe('#/session/session-1')
    expect(navigation.history.length).toBe(2)

    await capturedSessionViewProps.onEndSession()

    // Replace, not push: Back must not reopen the ended session.
    expect(navigation.history.length).toBe(2)
    expect(navigation.location.hash).toBe('#/statistik/session-1')
  })

  it('restores the stats screen from a session deep link', async () => {
    mockSessions.push({
      id: 'session-past',
      clubId: 'club-1',
      clubName: 'SW',
      mode: 'carry',
      rangeMin: 60,
      rangeMax: 110,
      unit: 'yd',
      startedAt: '2026-10-30T10:00:00.000Z',
      endedAt: '2026-10-30T10:30:00.000Z',
    })
    mockShots.push({
      id: 'shot-old',
      sessionId: 'session-past',
      clubId: 'club-1',
      targetDistance: 80,
      actualDistance: 78,
      unit: 'yd',
      mode: 'carry',
    })
    navigation.location.hash = '#/statistik/session-past'

    await initApp(container)

    expect(capturedStatsViewProps.session.id).toBe('session-past')
    expect(capturedStatsViewProps.shots).toHaveLength(1)
  })

  it('resumes a running session from its deep link', async () => {
    mockSessions.push({
      id: 'session-open',
      clubId: 'club-1',
      clubName: 'SW',
      mode: 'carry',
      rangeMin: 60,
      rangeMax: 110,
      unit: 'yd',
      startedAt: '2026-11-28T10:00:00.000Z',
      endedAt: null,
    })
    navigation.location.hash = '#/session/session-open'

    await initApp(container)

    expect(capturedSessionViewProps.machine.state).toBe('awaiting-result')
    expect(capturedSessionViewProps.machine.context.session.id).toBe('session-open')
    // The session stays open – resuming is not a silent end.
    expect(sessionRepoData('session-open')?.endedAt).toBeNull()
  })

  it('redirects an ended session deep link to its summary', async () => {
    mockSessions.push({
      id: 'session-done',
      clubId: 'club-1',
      clubName: 'SW',
      mode: 'carry',
      rangeMin: 60,
      rangeMax: 110,
      unit: 'yd',
      startedAt: '2026-10-30T10:00:00.000Z',
      endedAt: '2026-10-30T10:30:00.000Z',
    })
    navigation.location.hash = '#/session/session-done'

    await initApp(container)

    await vi.waitFor(() => {
      if (capturedStatsViewProps === null) throw new Error('stats view not rendered yet')
    })
    expect(capturedStatsViewProps.session.id).toBe('session-done')
    expect(navigation.location.hash).toBe('#/statistik/session-done')
    // The redirect replaced the entry instead of stacking a second one.
    expect(navigation.history.length).toBe(1)
  })

  it('keeps the settings draft across index/sub-screen and drops it when leaving', async () => {
    const DRAFT_KEY = 'wedge.draft.settings'
    globalThis.sessionStorage?.setItem(DRAFT_KEY, JSON.stringify({ 'settings-threshold': '7' }))

    await openConfigFromSetup()
    expect(globalThis.sessionStorage?.getItem(DRAFT_KEY)).not.toBeNull()

    // Index <-> sub-screen keeps the draft (a navigation, not a save/leave).
    await capturedConfigViewProps.onNavigate('unit')
    await capturedConfigViewProps.onBack()
    expect(capturedConfigViewProps.screen).toBe('index')
    expect(globalThis.sessionStorage?.getItem(DRAFT_KEY)).not.toBeNull()

    // Leaving the settings area dismisses it (it was never saved).
    await capturedConfigViewProps.onBack()
    expect(setupView.renderSetupView).toHaveBeenCalled()
    expect(globalThis.sessionStorage?.getItem(DRAFT_KEY)).toBeNull()
  })

  it('persists the browser-detected language exactly once on a fresh install', async () => {
    await initApp(container)

    expect(settingsRepo.updateSettings).toHaveBeenCalledWith({ language: 'de' })
    expect(i18n.language).toBe('de')
  })

  it('keeps a stored language and never re-detects it', async () => {
    settingsRepo.getSettings.mockResolvedValue({
      unit: 'yd',
      thresholdMode: 'absolute',
      threshold: 5,
      thresholdUnit: 'm',
      voiceEnabled: false,
      language: 'en',
    })

    await initApp(container)

    expect(
      settingsRepo.updateSettings.mock.calls.filter(([updates]) => 'language' in updates)
    ).toHaveLength(0)
    expect(i18n.language).toBe('en')
  })

  it('re-renders exactly the mounted screen on a language switch', async () => {
    await initApp(container)
    await openConfigFromSetup()
    const before = configView.renderConfigView.mock.calls.length

    await capturedConfigViewProps.onChangeLanguage('en')

    expect(configView.renderConfigView.mock.calls.length).toBe(before + 1)
    expect(i18n.language).toBe('en')
    expect(settingsRepo.updateSettings).toHaveBeenCalledWith({ language: 'en' })
  })

  function sessionRepoData(id) {
    return mockSessions.find((session) => session.id === id) ?? null
  }
})