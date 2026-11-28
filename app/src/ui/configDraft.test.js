import { describe, it, expect, vi } from 'vitest'
import { renderConfigView } from './configView.js'
import { captureConfigDraft, restoreConfigDraft } from './configDraft.js'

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

function renderView(overrides = {}) {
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
    ...overrides,
  })
}

/** Mirrors app.js render(): clear the container and build the view again. */
function rebuild(root, overrides = {}) {
  root.innerHTML = ''
  root.appendChild(renderView(overrides))
}

function createRoot() {
  const root = document.createElement('div')
  document.body.appendChild(root)
  root.appendChild(renderView())
  return root
}

describe('configDraft', () => {
  it('captures nothing when the settings view is not mounted', () => {
    const root = document.createElement('div')
    expect(captureConfigDraft(root)).toBeNull()
  })

  it('restores typed values and the focused element across a rebuild', () => {
    const root = createRoot()
    const serverInput = root.querySelector('#settings-server')
    serverInput.value = 'https://typo.example.test'
    serverInput.focus()
    serverInput.setSelectionRange(5, 9)
    root.querySelector('#settings-sync-secret').value = 'draft-secret'
    root.querySelector('#settings-sync-enabled').checked = true
    root.querySelector('#settings-unit').value = 'm'
    root.querySelector('#settings-retention-days').value = '90'
    // The club form is part of the same view and keeps a draft as well.
    root.querySelector('#club-name').value = 'SW'
    root.querySelector('#club-min').value = '60'
    root.querySelector('#club-max').value = '110'

    const draft = captureConfigDraft(root)
    expect(draft.focus.id).toBe('settings-server')

    // A render rebuilds from the *stored* settings (server URL, sync off, yd).
    rebuild(root)
    expect(root.querySelector('#settings-server').value).toBe('https://tincher.de')
    expect(root.querySelector('#settings-sync-enabled').checked).toBe(false)

    restoreConfigDraft(root, draft)

    expect(root.querySelector('#settings-server').value).toBe('https://typo.example.test')
    expect(root.querySelector('#settings-sync-secret').value).toBe('draft-secret')
    expect(root.querySelector('#settings-sync-enabled').checked).toBe(true)
    expect(root.querySelector('#settings-unit').value).toBe('m')
    expect(root.querySelector('#settings-retention-days').value).toBe('90')
    expect(root.querySelector('#club-name').value).toBe('SW')
    expect(root.querySelector('#club-min').value).toBe('60')
    expect(root.querySelector('#club-max').value).toBe('110')

    const restoredInput = root.querySelector('#settings-server')
    expect(document.activeElement).toBe(restoredInput)
    expect(restoredInput.selectionStart).toBe(5)
    expect(restoredInput.selectionEnd).toBe(9)
  })

  it('restores a draft that was created on a fresh view before any test ran', () => {
    // The device flow: open settings (nothing tested yet), type a server URL,
    // then an unrelated async render (e.g. a finishing auto sync) happens.
    const root = createRoot()
    const freshInput = root.querySelector('#settings-server')
    const TYPO = 'https://typo.example.test'
    freshInput.value = TYPO
    freshInput.focus()

    const draft = captureConfigDraft(root)
    rebuild(root, { syncTestResult: null, syncResult: null })
    restoreConfigDraft(root, draft)

    expect(root.querySelector('#settings-server').value).toBe(TYPO)
    expect(document.activeElement?.id).toBe('settings-server')
  })

  it('skips fields and a focus target that the new view no longer has', () => {
    const root = createRoot()
    root.querySelector('#settings-server').focus()
    const draft = captureConfigDraft(root)
    draft.fields.push({ id: 'gone-field', value: 'x' })
    draft.focus = { id: 'gone-field' }

    rebuild(root)
    expect(() => restoreConfigDraft(root, draft)).not.toThrow()
  })

  it('is a no-op without a draft or without a rendered view', () => {
    const root = createRoot()
    expect(() => restoreConfigDraft(root, null)).not.toThrow()
    const emptyRoot = document.createElement('div')
    expect(() => restoreConfigDraft(emptyRoot, captureConfigDraft(root))).not.toThrow()
  })

  it('does not capture focus that is outside the settings view', () => {
    const root = createRoot()
    const outside = document.createElement('button')
    document.body.appendChild(outside)
    outside.focus()

    const draft = captureConfigDraft(root)
    expect(draft.focus).toBeNull()
    outside.remove()
  })
})
