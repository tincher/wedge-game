import { describe, it, expect, vi, afterEach } from 'vitest'
import { renderConfigView } from './configView.js'
import {
  saveDraft,
  restoreDraft,
  clearDraft,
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
  voiceEnabled: false,
}

function renderView() {
  return renderConfigView({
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

function createRoot() {
  const root = document.createElement('div')
  document.body.appendChild(root)
  root.appendChild(renderView())
  return root
}

const SCOPE = 'settings'
const VALUES_KEY = `${DRAFT_KEY_PREFIX}${SCOPE}`

describe('settingsDraftStorage', () => {
  afterEach(() => {
    sessionStorage.clear()
    vi.useRealTimers()
  })

  it('saves and restores field values by id on a freshly built view', () => {
    const root = createRoot()
    root.querySelector('#settings-server').value = 'https://typo.example.test'
    root.querySelector('#settings-threshold').value = '7'
    root.querySelector('#settings-unit').value = 'm'
    root.querySelector('#settings-sync-enabled').checked = true
    root.querySelector('#settings-server').focus()

    saveDraft(SCOPE, root)

    // The payload is keyed by field id (DOM order does not matter).
    const stored = JSON.parse(sessionStorage.getItem(VALUES_KEY))
    expect(stored['settings-server']).toBe('https://typo.example.test')
    expect(stored['settings-unit']).toBe('m')
    expect(stored['settings-sync-enabled']).toBe(true)

    // A navigation builds the view from the stored settings again.
    const freshRoot = document.createElement('div')
    document.body.appendChild(freshRoot)
    freshRoot.appendChild(renderView())
    expect(freshRoot.querySelector('#settings-server').value).toBe('https://tincher.de')

    expect(restoreDraft(SCOPE, freshRoot)).toBe(true)

    expect(freshRoot.querySelector('#settings-server').value).toBe('https://typo.example.test')
    expect(freshRoot.querySelector('#settings-threshold').value).toBe('7')
    expect(freshRoot.querySelector('#settings-unit').value).toBe('m')
    expect(freshRoot.querySelector('#settings-sync-enabled').checked).toBe(true)
    expect(document.activeElement?.id).toBe('settings-server')
  })

  it('never persists the sync secret – value, field id and focus', () => {
    const root = createRoot()
    root.querySelector('#settings-server').value = 'https://typo.example.test'
    root.querySelector('#settings-sync-secret').value = 'draft-secret'
    root.querySelector('#settings-sync-secret').focus()

    saveDraft(SCOPE, root)

    const rawValues = sessionStorage.getItem(VALUES_KEY)
    const rawFocus = sessionStorage.getItem(`${VALUES_KEY}.focus`)
    expect(rawValues).not.toContain('draft-secret')
    expect(rawValues).not.toContain('settings-sync-secret')
    expect(rawFocus ?? '').not.toContain('settings-sync-secret')

    // The secret falls back to the stored value, never to the typed one.
    const freshRoot = document.createElement('div')
    document.body.appendChild(freshRoot)
    freshRoot.appendChild(renderView())
    restoreDraft(SCOPE, freshRoot)
    expect(freshRoot.querySelector('#settings-sync-secret').value).toBe('')
    // The mirror never focuses the secret field either.
    expect(freshRoot.contains(document.activeElement)).toBe(false)
  })

  it('clears values and focus', () => {
    const root = createRoot()
    root.querySelector('#settings-server').value = 'https://typo.example.test'
    saveDraft(SCOPE, root)
    expect(sessionStorage.getItem(VALUES_KEY)).not.toBeNull()

    clearDraft(SCOPE)

    expect(sessionStorage.getItem(VALUES_KEY)).toBeNull()
    expect(sessionStorage.getItem(`${VALUES_KEY}.focus`)).toBeNull()
    const freshRoot = document.createElement('div')
    document.body.appendChild(freshRoot)
    freshRoot.appendChild(renderView())
    expect(restoreDraft(SCOPE, freshRoot)).toBe(false)
  })

  it('ignores malformed or foreign-scope stored data', () => {
    sessionStorage.setItem(VALUES_KEY, '{not json')
    expect(restoreDraft(SCOPE, createRoot())).toBe(false)

    sessionStorage.setItem(VALUES_KEY, JSON.stringify({ nope: true }))
    expect(restoreDraft('other', createRoot())).toBe(false)
  })

  it('mirrors edits after the debounce and flushes on pagehide', () => {
    vi.useFakeTimers()
    const root = createRoot()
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
    const root = createRoot()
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
