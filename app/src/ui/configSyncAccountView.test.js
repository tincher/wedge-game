import { describe, it, expect, vi, afterEach } from 'vitest'
import { renderSyncSettingsView } from './configSyncView.js'

const BASE_SETTINGS = {
  unit: 'yd',
  serverUrl: 'https://sync.example.test',
  syncEnabled: true,
  syncSecret: 'shared-secret',
  storageMode: 'local-first',
  retentionDays: 30,
  authMode: 'single',
}

const ACCOUNT = {
  id: 'global',
  token: 'session-token',
  email: 'a@example.com',
  userId: 'user-1',
  signedIn: true,
}

function render(overrides = {}) {
  return renderSyncSettingsView({
    settings: BASE_SETTINGS,
    pendingCount: 0,
    onUpdateSettings: vi.fn(),
    onTestSyncConnection: vi.fn(),
    onSyncNow: vi.fn(),
    onBack: vi.fn(),
    ...overrides,
  })
}

const originalCredentials = Object.getOwnPropertyDescriptor(navigator, 'credentials')

function stubPasskeySupport() {
  Object.defineProperty(navigator, 'credentials', {
    value: { create: () => {}, get: () => {} },
    configurable: true,
  })
  vi.stubGlobal('PublicKeyCredential', class {})
}

afterEach(() => {
  vi.unstubAllGlobals()
  if (originalCredentials) {
    Object.defineProperty(navigator, 'credentials', originalCredentials)
  } else {
    delete navigator.credentials
  }
})

describe('sync credential block', () => {
  it('keeps the shared-secret field in single mode', () => {
    const el = render()

    expect(el.querySelector('#sync-credentials').dataset.authMode).toBe('single')
    expect(el.querySelector('#settings-sync-secret')).not.toBeNull()
    expect(el.querySelector('#settings-sync-secret').value).toBe('shared-secret')
    expect(el.querySelector('#auth-send-link')).toBeNull()
    expect(el.querySelector('#auth-sign-out')).toBeNull()
  })

  it('shows the sign-in flow and no secret field in multi mode', () => {
    const el = render({ settings: { ...BASE_SETTINGS, authMode: 'multi' } })

    expect(el.querySelector('#sync-credentials').dataset.authMode).toBe('multi')
    expect(el.querySelector('#settings-sync-secret')).toBeNull()
    expect(el.querySelector('#settings-auth-email')).not.toBeNull()
    expect(el.querySelector('#auth-send-link')).not.toBeNull()
    expect(el.querySelector('#auth-passkey-signin')).not.toBeNull()
    expect(el.querySelector('#auth-sign-out')).toBeNull()
    // No token ever reaches the DOM.
    expect(el.innerHTML).not.toContain('session-token')
  })

  it('shows the signed-in email and sign-out in multi mode', () => {
    const el = render({
      settings: { ...BASE_SETTINGS, authMode: 'multi' },
      account: ACCOUNT,
    })

    expect(el.querySelector('#auth-account-email').textContent).toBe(
      'Angemeldet als a@example.com'
    )
    expect(el.querySelector('#auth-sign-out')).not.toBeNull()
    expect(el.querySelector('#settings-auth-email')).toBeNull()
    expect(el.querySelector('#settings-sync-secret')).toBeNull()
  })

  it('warns about unsynced records before signing out', () => {
    const el = render({
      settings: { ...BASE_SETTINGS, authMode: 'multi' },
      account: ACCOUNT,
      pendingCount: 2,
      authUi: { signOutConfirm: true },
    })

    const warning = el.querySelector('#auth-signout-warning')
    expect(warning).not.toBeNull()
    expect(warning.textContent).toContain('2 Datensätze')
    expect(warning.textContent).toContain('nicht auf dem Server')
    expect(warning.textContent).toContain('gehen beim Abmelden verloren')
    expect(warning.querySelector('#auth-signout-confirm')).not.toBeNull()
    expect(warning.querySelector('#auth-signout-cancel')).not.toBeNull()
  })

  it('names the local data removal when nothing is pending', () => {
    const el = render({
      settings: { ...BASE_SETTINGS, authMode: 'multi' },
      account: ACCOUNT,
      authUi: { signOutConfirm: true },
    })

    const warning = el.querySelector('#auth-signout-warning')
    expect(warning.textContent).toContain('lokalen Trainingsdaten')
    expect(warning.textContent).not.toContain('nicht auf dem Server')
  })

  it('passes the typed email and the form server URL to the sign-in actions', () => {
    stubPasskeySupport()
    const onRequestMagicLink = vi.fn()
    const onPasskeySignIn = vi.fn()
    const el = render({
      settings: { ...BASE_SETTINGS, authMode: 'multi', serverUrl: 'https://stored.example' },
      authHandlers: { onRequestMagicLink, onPasskeySignIn },
    })
    el.querySelector('#settings-server').value = 'https://typed.example'

    el.querySelector('#settings-auth-email').value = 'b@example.com'
    el.querySelector('#auth-send-link').click()
    el.querySelector('#auth-passkey-signin').click()

    expect(onRequestMagicLink).toHaveBeenCalledWith('b@example.com', 'https://typed.example')
    expect(onPasskeySignIn).toHaveBeenCalledWith('b@example.com', 'https://typed.example')
  })

  it('re-renders only the credential block and keeps the typed server URL node', () => {
    let mode = 'single'
    let account = null
    const el = render({ buildAuthState: () => buildState() })
    function buildState() {
      return {
        mode,
        signedIn: Boolean(account),
        email: account?.email ?? '',
        accountEmail: account?.email ?? '',
        pendingCount: 0,
        status: null,
        error: null,
        signOutConfirm: false,
        busy: false,
        passkeySupported: false,
      }
    }
    const serverInput = el.querySelector('#settings-server')
    serverInput.value = 'https://typed.example'

    mode = 'multi'
    account = ACCOUNT
    el.updateAuthSection()

    expect(el.querySelector('#settings-server')).toBe(serverInput)
    expect(serverInput.value).toBe('https://typed.example')
    expect(el.querySelector('#sync-credentials').dataset.authMode).toBe('multi')
    expect(el.querySelector('#settings-sync-secret')).toBeNull()
    expect(el.querySelector('#auth-account-email').textContent).toContain('a@example.com')
  })

  it('renders an English error from the account flow as text', () => {
    const el = render({
      settings: { ...BASE_SETTINGS, authMode: 'multi' },
      authUi: { error: 'This sign-in link is invalid or has expired.' },
    })

    expect(el.querySelector('#auth-error').textContent).toBe(
      'This sign-in link is invalid or has expired.'
    )
  })

  it('keeps the secret when the form is saved in multi mode', () => {
    const onUpdateSettings = vi.fn()
    const el = render({
      settings: { ...BASE_SETTINGS, authMode: 'multi' },
      onUpdateSettings,
    })

    el.querySelector('#settings-form').dispatchEvent(new Event('submit', { cancelable: true }))

    expect(onUpdateSettings).toHaveBeenCalledWith(
      expect.objectContaining({ syncSecret: 'shared-secret' })
    )
  })

  it('explains that no shared secret is needed in multi mode', () => {
    const el = render({ settings: { ...BASE_SETTINGS, authMode: 'multi' } })

    expect(el.querySelector('#sync-credentials .hint').textContent).toContain('Shared Secret')
    expect(el.querySelector('#sync-credentials .hint').textContent).toContain('brauchst du nicht')
  })
})

describe('auth-mode discovery from the form', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('discovers a typed server URL (debounced) without a test or a secret', () => {
    vi.useFakeTimers()
    const onDiscoverAuthMode = vi.fn()
    const onTestSyncConnection = vi.fn()
    const el = render({ onDiscoverAuthMode, onTestSyncConnection })
    const input = el.querySelector('#settings-server')

    input.value = ' https://typed.example.test '
    input.dispatchEvent(new Event('input'))

    // One request per paused URL, never per keystroke – and never a test or a
    // credential: the mode endpoint is public.
    expect(onDiscoverAuthMode).not.toHaveBeenCalled()
    vi.advanceTimersByTime(499)
    expect(onDiscoverAuthMode).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(onDiscoverAuthMode).toHaveBeenCalledWith({ serverUrl: 'https://typed.example.test' })
    expect(onTestSyncConnection).not.toHaveBeenCalled()
  })

  it('coalesces fast typing into one discovery of the last value', () => {
    vi.useFakeTimers()
    const onDiscoverAuthMode = vi.fn()
    const el = render({ onDiscoverAuthMode })
    const input = el.querySelector('#settings-server')

    for (const value of ['https://ty', 'https://typed', 'https://typed.example.test']) {
      input.value = value
      input.dispatchEvent(new Event('input'))
      vi.advanceTimersByTime(100)
    }
    vi.advanceTimersByTime(500)

    expect(onDiscoverAuthMode).toHaveBeenCalledTimes(1)
    expect(onDiscoverAuthMode).toHaveBeenCalledWith({
      serverUrl: 'https://typed.example.test',
    })
  })

  it('makes no discovery for an empty URL', () => {
    vi.useFakeTimers()
    const onDiscoverAuthMode = vi.fn()
    const el = render({ onDiscoverAuthMode })
    const input = el.querySelector('#settings-server')

    input.value = '   '
    input.dispatchEvent(new Event('input'))
    vi.advanceTimersByTime(1000)

    expect(onDiscoverAuthMode).not.toHaveBeenCalled()
  })
})
