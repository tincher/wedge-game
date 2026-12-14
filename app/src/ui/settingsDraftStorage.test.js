import { describe, it, expect, vi, afterEach } from 'vitest'
import { renderConfigView } from './configView.js'
import {
  saveDraft,
  restoreDraft,
  readDraft,
  clearDraft,
  clearDraftFields,
  persistDraftOnInput,
  DRAFT_KEY_PREFIX,
} from './settingsDraftStorage.js'

const storedSettings = {
  unit: 'yd',
  thresholdMode: 'absolute',
  threshold: 5,
  thresholdUnit: 'm',
  serverUrl: 'https://tincher.de',
  syncEnabled: false,
  syncSecret: '',
  storageMode: 'local-first',
  retentionDays: 30,
  // The mirror tests exercise the shared-secret field, so the mode is known.
  authMode: 'single',
  voiceEnabled: false,
}

// The fields live on different sub-screens now; the mirror is one id-keyed
// payload for the whole settings area and must span (and merge across) them.
function renderView(screen = 'sync') {
  return renderConfigView({
    screen,
    clubs: [],
    settings: storedSettings,
    voiceStatus: null,
    onSaveClub: vi.fn(),
    onDeleteClub: vi.fn(),
    onUpdateSettings: vi.fn(),
    onToggleVoiceEnabled: vi.fn(),
    onTestSyncConnection: vi.fn(),
    onSyncNow: vi.fn(),
    onExportAll: vi.fn(),
    onExportServer: vi.fn(),
    onBack: vi.fn(),
  })
}

function createRoot(screen = 'sync') {
  const root = document.createElement('div')
  document.body.appendChild(root)
  root.appendChild(renderView(screen))
  return root
}

const SCOPE = 'settings'
const VALUES_KEY = `${DRAFT_KEY_PREFIX}${SCOPE}`

describe('settingsDraftStorage', () => {
  afterEach(() => {
    document.body.innerHTML = ''
    sessionStorage.clear()
    vi.useRealTimers()
  })

  it('saves and restores field values by id on freshly built sub-screens', () => {
    // Unit and threshold are typed first (no focus captured yet), then the
    // sync draft with the caret – the payload merges both sub-screens.
    const unitRoot = createRoot('unit')
    unitRoot.querySelector('#settings-threshold').value = '7'
    unitRoot.querySelector('#settings-unit').value = 'm'
    saveDraft(SCOPE, unitRoot)

    const syncRoot = createRoot('sync')
    syncRoot.querySelector('#settings-server').value = 'https://typo.example.test'
    syncRoot.querySelector('#settings-sync-enabled').checked = true
    syncRoot.querySelector('#settings-server').focus()
    saveDraft(SCOPE, syncRoot)

    // The payload is keyed by field id (DOM order does not matter) and keeps
    // the entries of the other sub-screen.
    const stored = JSON.parse(sessionStorage.getItem(VALUES_KEY))
    expect(stored['settings-server']).toBe('https://typo.example.test')
    expect(stored['settings-unit']).toBe('m')
    expect(stored['settings-threshold']).toBe('7')
    expect(stored['settings-sync-enabled']).toBe(true)

    // A navigation builds the screens from the stored settings again.
    const freshUnitRoot = createRoot('unit')
    expect(freshUnitRoot.querySelector('#settings-threshold').value).toBe('5')
    const freshSyncRoot = createRoot('sync')
    expect(freshSyncRoot.querySelector('#settings-server').value).toBe('https://tincher.de')

    expect(restoreDraft(SCOPE, freshUnitRoot)).toBe(true)
    expect(restoreDraft(SCOPE, freshSyncRoot)).toBe(true)

    expect(freshUnitRoot.querySelector('#settings-threshold').value).toBe('7')
    expect(freshUnitRoot.querySelector('#settings-unit').value).toBe('m')
    expect(freshSyncRoot.querySelector('#settings-server').value).toBe('https://typo.example.test')
    expect(freshSyncRoot.querySelector('#settings-sync-enabled').checked).toBe(true)
    expect(document.activeElement?.id).toBe('settings-server')
  })

  it('never persists the sync secret – value, field id and focus', () => {
    const root = createRoot('sync')
    root.querySelector('#settings-server').value = 'https://typo.example.test'
    root.querySelector('#settings-sync-secret').value = 'draft-secret'
    root.querySelector('#settings-sync-secret').focus()

    saveDraft(SCOPE, root)

    const rawValues = sessionStorage.getItem(VALUES_KEY)
    const rawFocus = sessionStorage.getItem(`${VALUES_KEY}.focus`)
    expect(rawValues).not.toContain('draft-secret')
    expect(rawValues).not.toContain('settings-sync-secret')
    expect(rawFocus ?? '').not.toContain('settings-sync-secret')

    // The app seeds its in-memory draft from this payload on boot; the secret
    // must not appear there either.
    expect(readDraft(SCOPE)).not.toHaveProperty('settings-sync-secret')

    // The secret falls back to the stored value, never to the typed one.
    const freshRoot = createRoot('sync')
    restoreDraft(SCOPE, freshRoot)
    expect(freshRoot.querySelector('#settings-sync-secret').value).toBe('')
    // The mirror never focuses the secret field either.
    expect(freshRoot.contains(document.activeElement)).toBe(false)
  })

  it('never persists the account session token', () => {
    // The account flow renders the email but never the session token; the
    // exclusion list still names the token's field id so a future field (or a
    // browser autofill) can never write it into the mirror.
    const root = document.createElement('div')
    root.innerHTML =
      '<input id="settings-auth-email" value="a@example.com">' +
      '<input id="settings-auth-token" value="session-token">'
    document.body.appendChild(root)

    saveDraft(SCOPE, root)

    const rawValues = sessionStorage.getItem(VALUES_KEY)
    expect(rawValues).toContain('a@example.com')
    expect(rawValues).not.toContain('session-token')
    expect(rawValues).not.toContain('settings-auth-token')
    expect(readDraft(SCOPE)).not.toHaveProperty('settings-auth-token')
  })

  it('never persists the sign-in code – value, field id and focus', () => {
    const root = document.createElement('div')
    root.innerHTML =
      '<input id="settings-auth-email" value="a@example.com">' +
      '<input id="settings-auth-code" value="K7MQ-2XPD">'
    document.body.appendChild(root)
    root.querySelector('#settings-auth-code').focus()

    saveDraft(SCOPE, root)

    const rawValues = sessionStorage.getItem(VALUES_KEY)
    const rawFocus = sessionStorage.getItem(`${VALUES_KEY}.focus`)
    expect(rawValues).toContain('a@example.com')
    expect(rawValues).not.toContain('K7MQ-2XPD')
    expect(rawValues).not.toContain('settings-auth-code')
    expect(rawFocus ?? '').not.toContain('settings-auth-code')
    expect(readDraft(SCOPE)).not.toHaveProperty('settings-auth-code')

    const freshRoot = document.createElement('div')
    freshRoot.innerHTML =
      '<input id="settings-auth-email">' + '<input id="settings-auth-code">'
    document.body.appendChild(freshRoot)
    restoreDraft(SCOPE, freshRoot)
    expect(freshRoot.querySelector('#settings-auth-email').value).toBe('a@example.com')
    expect(freshRoot.querySelector('#settings-auth-code').value).toBe('')
  })

  it('clears values and focus', () => {
    const root = createRoot('sync')
    root.querySelector('#settings-server').value = 'https://typo.example.test'
    saveDraft(SCOPE, root)
    expect(sessionStorage.getItem(VALUES_KEY)).not.toBeNull()

    clearDraft(SCOPE)

    expect(sessionStorage.getItem(VALUES_KEY)).toBeNull()
    expect(sessionStorage.getItem(`${VALUES_KEY}.focus`)).toBeNull()
    const freshRoot = createRoot('sync')
    expect(restoreDraft(SCOPE, freshRoot)).toBe(false)
  })

  it('drops only the fields a save persisted, keeping other sub-screen drafts', () => {
    const unitRoot = createRoot('unit')
    unitRoot.querySelector('#settings-threshold').value = '9'
    saveDraft(SCOPE, unitRoot)
    const syncRoot = createRoot('sync')
    syncRoot.querySelector('#settings-server').value = 'https://typo.example.test'
    saveDraft(SCOPE, syncRoot)

    // A successful sync save clears exactly the sync fields; the unit draft
    // (including untouched fields of that screen) stays.
    clearDraftFields(SCOPE, [
      'settings-server',
      'settings-sync-enabled',
      'settings-storage-mode',
      'settings-retention-days',
    ])

    const remaining = JSON.parse(sessionStorage.getItem(VALUES_KEY))
    expect(remaining['settings-threshold']).toBe('9')
    expect(remaining).not.toHaveProperty('settings-server')

    // The last unit field empties the payload, so a reload sees no draft.
    clearDraftFields(SCOPE, ['settings-unit', 'settings-threshold-mode', 'settings-threshold', 'settings-language'])
    expect(sessionStorage.getItem(VALUES_KEY)).toBeNull()
  })

  it('ignores malformed or foreign-scope stored data', () => {
    sessionStorage.setItem(VALUES_KEY, '{not json')
    expect(restoreDraft(SCOPE, createRoot('sync'))).toBe(false)
    expect(readDraft(SCOPE)).toBeNull()

    // Only string/boolean field values are a draft; anything else is ignored.
    sessionStorage.setItem(VALUES_KEY, JSON.stringify({ nope: 42 }))
    expect(readDraft(SCOPE)).toBeNull()
    expect(restoreDraft('other', createRoot('sync'))).toBe(false)
  })

  it('mirrors edits after the debounce and flushes on pagehide', () => {
    vi.useFakeTimers()
    const root = createRoot('sync')
    const listener = persistDraftOnInput(SCOPE, root, { isActive: () => true, debounceMs: 200 })

    const input = root.querySelector('#settings-server')
    input.value = 'https://typo.example.test'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    expect(sessionStorage.getItem(VALUES_KEY)).toBeNull()

    vi.advanceTimersByTime(200)
    expect(JSON.parse(sessionStorage.getItem(VALUES_KEY))['settings-server']).toBe(
      'https://typo.example.test'
    )

    // iOS may suspend the app without another input event: pagehide flushes.
    sessionStorage.clear()
    input.value = 'https://flush.example.test'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    window.dispatchEvent(new Event('pagehide'))
    expect(JSON.parse(sessionStorage.getItem(VALUES_KEY))['settings-server']).toBe(
      'https://flush.example.test'
    )
    listener.detach()
  })

  it('does not mirror edits outside its view or after cancel', () => {
    vi.useFakeTimers()
    const root = createRoot('sync')
    let active = false
    const listener = persistDraftOnInput(SCOPE, root, { isActive: () => active, debounceMs: 200 })

    const input = root.querySelector('#settings-server')
    input.value = 'https://ignored.example.test'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    vi.advanceTimersByTime(200)
    expect(sessionStorage.getItem(VALUES_KEY)).toBeNull()

    active = true
    input.value = 'https://cancelled.example.test'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    // An explicit save cancels the pending write before it lands.
    listener.cancel()
    vi.advanceTimersByTime(200)
    expect(sessionStorage.getItem(VALUES_KEY)).toBeNull()
    listener.detach()
  })
})
