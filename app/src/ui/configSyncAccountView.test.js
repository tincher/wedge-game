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
    // The credential field is grouped like every other form field.
    const secretField = el.querySelector('#settings-sync-secret').closest('.field')
    expect(secretField).not.toBeNull()
    expect(secretField.querySelector('label[for="settings-sync-secret"]')).not.toBeNull()
  })

  it('shows the sign-in flow and no secret field in multi mode', () => {
    const el = render({ settings: { ...BASE_SETTINGS, authMode: 'multi' } })

    expect(el.querySelector('#sync-credentials').dataset.authMode).toBe('multi')
    expect(el.querySelector('#settings-sync-secret')).toBeNull()
    expect(el.querySelector('#settings-auth-email')).not.toBeNull()
    expect(el.querySelector('#auth-send-link')).not.toBeNull()
    expect(el.querySelector('#auth-passkey-signin')).not.toBeNull()
    expect(el.querySelector('#auth-sign-out')).toBeNull()
    expect(el.querySelector('#settings-auth-code')).toBeNull()
    // No token ever reaches the DOM.
    expect(el.innerHTML).not.toContain('session-token')
    // Email and send action sit in the credential block without a secret field.
    const emailField = el.querySelector('#settings-auth-email').closest('.field')
    expect(emailField).not.toBeNull()
    expect(emailField.querySelector('label[for="settings-auth-email"]')).not.toBeNull()
  })

  it('makes the passkey button the primary sign-in action above the email fallback', () => {
    stubPasskeySupport()
    const el = render({ settings: { ...BASE_SETTINGS, authMode: 'multi' } })
    const passkey = el.querySelector('#auth-passkey-signin')
    const html = el.querySelector('#sync-credentials').innerHTML

    expect(passkey.classList.contains('btn-primary')).toBe(true)
    expect(html.indexOf('auth-passkey-signin')).toBeLessThan(
      html.indexOf('settings-auth-email')
    )
    expect(html.indexOf('settings-auth-email')).toBeLessThan(
      html.indexOf('auth-send-link')
    )
    expect(el.querySelector('#settings-sync-secret')).toBeNull()
  })

  it('renders the code entry, verify action and resend after a code request', () => {
    const el = render({
      settings: { ...BASE_SETTINGS, authMode: 'multi' },
      authUi: { status: 'linkSent', email: 'b@example.com', code: 'K7MQ-2XPD' },
    })

    const code = el.querySelector('#settings-auth-code')
    expect(code).not.toBeNull()
    expect(code.getAttribute('inputmode')).toBe('text')
    expect(code.getAttribute('autocomplete')).toBe('one-time-code')
    expect(code.getAttribute('autocapitalize')).toBe('characters')
    expect(code.value).toBe('K7MQ-2XPD')
    expect(el.querySelector('#settings-auth-email').value).toBe('b@example.com')
    expect(el.querySelector('#auth-verify-code')).not.toBeNull()
    const resend = el.querySelector('#auth-send-link')
    expect(resend.textContent).toContain('Neuen Code senden')
    expect(el.querySelector('#auth-status').textContent).toContain('Gib den Code in der App ein')
    expect(el.querySelector('#settings-sync-secret')).toBeNull()
    // The typed code is rendered into its field only, never a shared secret.
    expect(el.innerHTML).not.toContain('shared-secret')
    const codeField = el.querySelector('#settings-auth-code').closest('.field')
    expect(codeField).not.toBeNull()
    expect(codeField.querySelector('label[for="settings-auth-code"]')).not.toBeNull()
  })

  it('keeps the code field and server error after a rejected code', () => {
    const el = render({
      settings: { ...BASE_SETTINGS, authMode: 'multi' },
      authUi: {
        status: 'linkSent',
        email: 'b@example.com',
        code: 'k7mq-bad',
        error: 'This sign-in code is invalid or has expired.',
      },
    })

    expect(el.querySelector('#settings-auth-code').value).toBe('k7mq-bad')
    expect(el.querySelector('#auth-verify-code')).not.toBeNull()
    expect(el.querySelector('#auth-error').textContent).toBe(
      'This sign-in code is invalid or has expired.'
    )
  })

  it('passes the code, email and form URL to the code actions', () => {
    stubPasskeySupport()
    const onVerifyCode = vi.fn()
    const onCodeChange = vi.fn()
    const onRequestMagicLink = vi.fn()
    const el = render({
      settings: { ...BASE_SETTINGS, authMode: 'multi', serverUrl: 'https://stored.example' },
      authUi: { status: 'linkSent', email: 'b@example.com' },
      authHandlers: { onVerifyCode, onCodeChange, onRequestMagicLink },
    })
    el.querySelector('#settings-server').value = 'https://typed.example'

    const code = el.querySelector('#settings-auth-code')
    code.value = 'k7mq-2xpd'
    code.dispatchEvent(new Event('input'))
    el.querySelector('#auth-verify-code').click()
    el.querySelector('#auth-send-link').click()

    expect(onCodeChange).toHaveBeenCalledWith('k7mq-2xpd')
    expect(onVerifyCode).toHaveBeenCalledWith('k7mq-2xpd', 'https://typed.example')
    expect(onRequestMagicLink).toHaveBeenCalledWith('b@example.com', 'https://typed.example')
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
    expect(el.querySelector('#auth-passkey-offer')).toBeNull()
  })

  it('offers passkey registration after a code sign-in and reuses the passkey action', () => {
    stubPasskeySupport()
    const onAddPasskey = vi.fn()
    const onDismissPasskeyOffer = vi.fn()
    const el = render({
      settings: { ...BASE_SETTINGS, authMode: 'multi' },
      account: ACCOUNT,
      authUi: { offeredPasskey: true },
      authHandlers: { onAddPasskey, onDismissPasskeyOffer },
    })

    const offer = el.querySelector('#auth-passkey-offer')
    expect(offer).not.toBeNull()
    expect(offer.textContent).toContain('Passkey speichern')
    el.querySelector('#auth-passkey-offer-save').click()
    el.querySelector('#auth-passkey-offer-dismiss').click()
    expect(onAddPasskey).toHaveBeenCalledTimes(1)
    expect(onDismissPasskeyOffer).toHaveBeenCalledTimes(1)
  })

  it('hides the passkey offer when WebAuthn is unavailable', () => {
    const el = render({
      settings: { ...BASE_SETTINGS, authMode: 'multi' },
      account: ACCOUNT,
      authUi: { offeredPasskey: true },
    })

    expect(el.querySelector('#auth-passkey-offer')).toBeNull()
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

    expect(el.querySelector('#sync-credentials .hint').textContent).toContain('Server-Geheimnis')
    expect(el.querySelector('#sync-credentials .hint').textContent).toContain(
      'brauchst du nicht'
    )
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

  it('probes once when sync is switched on, for the prefilled URL', () => {
    const onDiscoverAuthMode = vi.fn()
    const el = render({
      settings: { ...BASE_SETTINGS, authMode: null, syncEnabled: false },
      onDiscoverAuthMode,
    })
    const toggle = el.querySelector('#settings-sync-enabled')

    toggle.checked = true
    toggle.dispatchEvent(new Event('change'))

    // The explicit "I want to connect" gesture asks the public endpoint once
    // for the URL the form already shows – no save, no reload.
    expect(onDiscoverAuthMode).toHaveBeenCalledTimes(1)
    expect(onDiscoverAuthMode).toHaveBeenCalledWith({ serverUrl: BASE_SETTINGS.serverUrl })
  })

  it('probes the typed URL, not the stored one, when sync is switched on', () => {
    const onDiscoverAuthMode = vi.fn()
    const el = render({
      settings: { ...BASE_SETTINGS, authMode: null, syncEnabled: false },
      onDiscoverAuthMode,
    })
    el.querySelector('#settings-server').value = 'https://typed.example.test'
    const toggle = el.querySelector('#settings-sync-enabled')

    toggle.checked = true
    toggle.dispatchEvent(new Event('change'))

    expect(onDiscoverAuthMode).toHaveBeenCalledWith({ serverUrl: 'https://typed.example.test' })
  })

  it('falls back to the stored URL when the field is empty and sync is switched on', () => {
    const onDiscoverAuthMode = vi.fn()
    const el = render({
      settings: { ...BASE_SETTINGS, authMode: null, syncEnabled: false },
      onDiscoverAuthMode,
    })
    el.querySelector('#settings-server').value = ''
    const toggle = el.querySelector('#settings-sync-enabled')

    toggle.checked = true
    toggle.dispatchEvent(new Event('change'))

    expect(onDiscoverAuthMode).toHaveBeenCalledWith({ serverUrl: BASE_SETTINGS.serverUrl })
  })

  it('never probes when sync is switched off', () => {
    const onDiscoverAuthMode = vi.fn()
    const el = render({ onDiscoverAuthMode })
    const toggle = el.querySelector('#settings-sync-enabled')
    expect(toggle.checked).toBe(true)

    toggle.checked = false
    toggle.dispatchEvent(new Event('change'))

    expect(onDiscoverAuthMode).not.toHaveBeenCalled()
  })
})

describe('neutral credential area', () => {
  const NEUTRAL = { ...BASE_SETTINGS, authMode: null, syncEnabled: false }

  it('shows neither the secret nor the account flow while the mode is unknown', () => {
    const el = render({ settings: NEUTRAL })

    expect(el.querySelector('#sync-credentials').dataset.authMode).toBe('unknown')
    expect(el.querySelector('#settings-sync-secret')).toBeNull()
    expect(el.querySelector('#auth-send-link')).toBeNull()
    expect(el.querySelector('#auth-passkey-signin')).toBeNull()
    expect(el.querySelector('#auth-account-email')).toBeNull()
    const status = el.querySelector('#auth-mode-status')
    expect(status).not.toBeNull()
    expect(status.textContent).toContain('Noch unbekannt, ob dieser Server Konten nutzt')
    // The neutral area is not an error surface.
    expect(el.querySelector('#sync-credentials .error')).toBeNull()
  })

  it('says the server is being checked while the probe runs', () => {
    const el = render({
      settings: NEUTRAL,
      authProbe: { serverUrl: BASE_SETTINGS.serverUrl, status: 'pending' },
    })

    expect(el.querySelector('#auth-mode-status').textContent).toContain('Server wird geprüft')
    expect(el.querySelector('#auth-mode-retry')).toBeNull()
  })

  it('names an unreachable server and offers one manual retry', () => {
    const onDiscoverAuthMode = vi.fn()
    const el = render({
      settings: NEUTRAL,
      authProbe: { serverUrl: BASE_SETTINGS.serverUrl, status: 'unavailable' },
      onDiscoverAuthMode,
    })

    expect(el.querySelector('#auth-mode-status').textContent).toContain('nicht erreichbar')
    expect(el.querySelector('#settings-sync-secret')).toBeNull()
    el.querySelector('#auth-mode-retry').click()
    // Exactly one re-probe of the URL in play; no polling loop.
    expect(onDiscoverAuthMode).toHaveBeenCalledTimes(1)
    expect(onDiscoverAuthMode).toHaveBeenCalledWith({ serverUrl: BASE_SETTINGS.serverUrl })
  })

  it('says offline instead of pretending to check', () => {
    const el = render({
      settings: NEUTRAL,
      authProbe: { serverUrl: BASE_SETTINGS.serverUrl, status: 'offline' },
    })

    expect(el.querySelector('#auth-mode-status').textContent).toContain('Offline')
  })

  it('keeps the stored secret out of the form while the area is neutral', () => {
    const onUpdateSettings = vi.fn()
    const el = render({ settings: NEUTRAL, onUpdateSettings })

    el.querySelector('#settings-form').dispatchEvent(new Event('submit', { cancelable: true }))

    // The field does not exist, so the save keeps the stored secret untouched.
    expect(onUpdateSettings).toHaveBeenCalledWith(
      expect.objectContaining({ syncSecret: 'shared-secret' })
    )
  })
})

describe('sync disclosure account focus and hierarchy', () => {
  function stateModel(overrides = {}) {
    return {
      mode: 'multi',
      secret: '',
      signedIn: false,
      email: '',
      accountEmail: '',
      code: '',
      pendingCount: 0,
      status: null,
      error: null,
      offeredPasskey: false,
      signOutConfirm: false,
      busy: false,
      probeStatus: null,
      passkeySupported: true,
      ...overrides,
    }
  }

  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('keeps the neutral mode block hidden while sync is off and reveals the discovered state on toggle', () => {
    let live = stateModel({ mode: 'unknown', probeStatus: 'unavailable' })
    const el = render({
      settings: { ...BASE_SETTINGS, syncEnabled: false, authMode: null },
      buildAuthState: () => live,
    })
    const credentials = el.querySelector('#sync-credentials')
    expect(credentials.hidden).toBe(true)
    expect(credentials.querySelector('#auth-mode-status')).not.toBeNull()
    expect(credentials.querySelector('#auth-mode-retry').closest('.sync-mode-status')).not.toBeNull()
    expect(credentials.querySelector('#auth-mode-retry').closest('.sync-actions')).toBeNull()

    live = stateModel({ mode: 'multi' })
    el.updateAuthSection()
    expect(credentials.dataset.authMode).toBe('multi')
    expect(credentials.hidden).toBe(true)
    expect(credentials.querySelector('#auth-passkey-signin')).not.toBeNull()

    const toggle = el.querySelector('#settings-sync-enabled')
    toggle.checked = true
    toggle.dispatchEvent(new Event('change', { bubbles: true }))
    expect(credentials.hidden).toBe(false)
    expect(credentials.dataset.authMode).toBe('multi')
    expect(el.querySelector('#auth-passkey-signin')).not.toBeNull()
  })

  it('demotes the passkey action to secondary while the form is dirty', () => {
    const el = render({ settings: { ...BASE_SETTINGS, syncEnabled: true, authMode: 'multi' } })
    const passkey = el.querySelector('#auth-passkey-signin')
    expect(passkey.classList.contains('btn-primary')).toBe(true)

    const server = el.querySelector('#settings-server')
    server.value = 'https://other.example.test'
    server.dispatchEvent(new Event('input', { bubbles: true }))

    expect(passkey.classList.contains('btn-secondary')).toBe(true)
    expect(passkey.classList.contains('btn-primary')).toBe(false)
    expect(el.querySelector('#save-sync').hidden).toBe(false)
    expect(el.querySelector('#save-sync').classList.contains('btn-primary')).toBe(true)

    server.value = BASE_SETTINGS.serverUrl
    server.dispatchEvent(new Event('input', { bubbles: true }))
    expect(el.querySelector('#auth-passkey-signin').classList.contains('btn-primary')).toBe(true)
  })

  it('focuses the code field after a successful code request', () => {
    let live = stateModel({ mode: 'multi', signedIn: false })
    const el = render({
      settings: { ...BASE_SETTINGS, authMode: 'multi' },
      buildAuthState: () => live,
    })
    document.body.appendChild(el)

    live = stateModel({ mode: 'multi', signedIn: false, status: 'linkSent', email: 'b@example.com' })
    el.updateAuthSection()

    expect(el.querySelector('#settings-auth-code')).not.toBeNull()
    expect(document.activeElement).toBe(el.querySelector('#settings-auth-code'))
  })

  it('focuses the sign-out warning, isolates it and restores the account actions on cancel', () => {
    let live = stateModel({
      mode: 'multi',
      signedIn: true,
      accountEmail: 'a@example.com',
      pendingCount: 2,
    })
    const el = render({
      settings: { ...BASE_SETTINGS, authMode: 'multi' },
      buildAuthState: () => live,
    })
    document.body.appendChild(el)
    expect(el.querySelector('#auth-passkey-offer')).toBeNull()

    live = { ...live, signOutConfirm: true }
    el.updateAuthSection()

    const warning = el.querySelector('#auth-signout-warning')
    expect(warning).not.toBeNull()
    expect(warning.getAttribute('role')).toBe('alert')
    expect(warning.getAttribute('tabindex')).toBe('-1')
    expect(warning.textContent).toContain('2 Datensätze')
    expect(document.activeElement).toBe(warning)
    expect(el.querySelector('#auth-add-passkey')).toBeNull()
    expect(el.querySelector('#auth-sign-out')).toBeNull()
    expect(el.querySelector('#auth-signout-confirm').classList.contains('btn-danger')).toBe(true)
    expect(el.querySelector('#auth-signout-cancel').classList.contains('btn-secondary')).toBe(true)
    expect(el.querySelector('#sync-save-bar').hidden).toBe(true)
    const visiblePrimaries = [...el.querySelectorAll('.btn-primary')].filter(
      (button) => !button.hidden && !button.closest('[hidden]')
    )
    expect(visiblePrimaries).toHaveLength(0)

    live = { ...live, signOutConfirm: false }
    el.updateAuthSection()
    expect(el.querySelector('#auth-signout-warning')).toBeNull()
    expect(el.querySelector('#auth-sign-out')).not.toBeNull()
    expect(document.activeElement).toBe(el.querySelector('#auth-sign-out'))
  })
})
