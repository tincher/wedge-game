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
  // Draft/mirror tests exercise the shared-secret flow, so the mode is known.
  authMode: 'single',
  voiceEnabled: false,
}

function renderView(overrides = {}) {
  return renderConfigView({
    screen: 'index',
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

function createRoot(overrides = {}) {
  const root = document.createElement('div')
  document.body.appendChild(root)
  root.appendChild(renderView(overrides))
  return root
}

describe('configDraft', () => {
  it('captures nothing when the settings view is not mounted', () => {
    const root = document.createElement('div')
    expect(captureConfigDraft(root)).toBeNull()
  })

  it('restores typed values and the focused element across a rebuild', () => {
    const root = createRoot({ screen: 'sync' })
    const serverInput = root.querySelector('#settings-server')
    serverInput.value = 'https://typo.example.test'
    serverInput.focus()
    serverInput.setSelectionRange(5, 9)
    root.querySelector('#settings-sync-secret').value = 'draft-secret'
    root.querySelector('#settings-sync-enabled').checked = true
    root.querySelector('#settings-retention-days').value = '90'

    const draft = captureConfigDraft(root)
    expect(draft.focus.id).toBe('settings-server')

    // A render rebuilds from the *stored* settings (server URL, sync off).
    rebuild(root, { screen: 'sync' })
    expect(root.querySelector('#settings-server').value).toBe('https://tincher.de')
    expect(root.querySelector('#settings-sync-enabled').checked).toBe(false)

    restoreConfigDraft(root, draft)

    expect(root.querySelector('#settings-server').value).toBe('https://typo.example.test')
    expect(root.querySelector('#settings-sync-secret').value).toBe('draft-secret')
    expect(root.querySelector('#settings-sync-enabled').checked).toBe(true)
    expect(root.querySelector('#settings-retention-days').value).toBe('90')

    const restoredInput = root.querySelector('#settings-server')
    expect(document.activeElement).toBe(restoredInput)
    expect(restoredInput.selectionStart).toBe(5)
    expect(restoredInput.selectionEnd).toBe(9)
  })

  it('restores a unit and a club draft after another screen was rendered', () => {
    // Draft values survive a screen change: each sub-screen only holds its own
    // fields, so the store must span them (spec: no silent draft loss).
    const root = createRoot({ screen: 'unit' })
    root.querySelector('#settings-unit').value = 'm'
    const unitDraft = captureConfigDraft(root)

    rebuild(root, { screen: 'clubs' })
    root.querySelector('#club-name').value = 'SW'
    root.querySelector('#club-min').value = '60'
    root.querySelector('#club-max').value = '110'
    const clubDraft = captureConfigDraft(root)

    // Rebuilding the unit screen from the stored settings shows yd again …
    rebuild(root, { screen: 'unit' })
    expect(root.querySelector('#settings-unit').value).toBe('yd')
    restoreConfigDraft(root, unitDraft)
    expect(root.querySelector('#settings-unit').value).toBe('m')

    // … and the club draft comes back when the bag is shown again.
    rebuild(root, { screen: 'clubs' })
    expect(root.querySelector('#club-name').value).toBe('')
    restoreConfigDraft(root, clubDraft)
    expect(root.querySelector('#club-name').value).toBe('SW')
    expect(root.querySelector('#club-min').value).toBe('60')
    expect(root.querySelector('#club-max').value).toBe('110')
  })

  it('restores a draft that was created on a fresh view before any test ran', () => {
    // The device flow: open settings (nothing tested yet), type a server URL,
    // then an unrelated async render (e.g. a finishing auto sync) happens.
    const root = createRoot({ screen: 'sync' })
    const freshInput = root.querySelector('#settings-server')
    const TYPO = 'https://typo.example.test'
    freshInput.value = TYPO
    freshInput.focus()

    const draft = captureConfigDraft(root)
    rebuild(root, { screen: 'sync', syncTestResult: null, syncResult: null })
    restoreConfigDraft(root, draft)

    expect(root.querySelector('#settings-server').value).toBe(TYPO)
    expect(document.activeElement?.id).toBe('settings-server')
  })

  it('skips fields and a focus target that the new view no longer has', () => {
    const root = createRoot({ screen: 'sync' })
    root.querySelector('#settings-server').focus()
    const draft = captureConfigDraft(root)
    draft.fields.push({ id: 'gone-field', value: 'x' })
    draft.focus = { id: 'gone-field' }

    // The unit screen does not render any of the sync fields.
    rebuild(root, { screen: 'unit' })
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
