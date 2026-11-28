import { describe, it, expect, vi } from 'vitest'
import { renderConfigView } from './configView.js'

function render(overrides = {}) {
  return renderConfigView({
    clubs: [],
    settings: {
      unit: 'yd',
      thresholdMode: 'absolute',
      threshold: 5,
      thresholdUnit: 'm',
      serverUrl: 'http://wedge.internal',
      voiceEnabled: false,
    },
    voiceStatus: null,
    onSaveClub: vi.fn(),
    onDeleteClub: vi.fn(),
    onUpdateSettings: vi.fn(),
    onToggleVoiceEnabled: vi.fn(),
    onBack: vi.fn(),
    ...overrides,
  })
}

function submitSettings(el) {
  el.querySelector('#settings-form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
}

describe('configView threshold settings', () => {
  it('pre-fills mode and value and shows the unit in absolute mode', () => {
    const el = render()

    expect(el.querySelector('#settings-threshold-mode').value).toBe('absolute')
    expect(el.querySelector('#settings-threshold').value).toBe('5')
    expect(el.querySelector('#settings-threshold-label').textContent).toContain('(m)')
  })

  it('shows percent and allows decimals in percent mode', () => {
    const onUpdateSettings = vi.fn()
    const el = render({ onUpdateSettings })

    const mode = el.querySelector('#settings-threshold-mode')
    mode.value = 'percent'
    mode.dispatchEvent(new Event('change'))

    expect(el.querySelector('#settings-threshold-label').textContent).toContain('(%)')

    el.querySelector('#settings-threshold').value = '7.5'
    submitSettings(el)

    expect(onUpdateSettings).toHaveBeenCalledWith(
      expect.objectContaining({ thresholdMode: 'percent', threshold: 7.5 })
    )
  })

  it('rejects a non-integer absolute threshold and does not save', () => {
    const onUpdateSettings = vi.fn()
    const el = render({ onUpdateSettings })

    el.querySelector('#settings-threshold').value = '5.5'
    submitSettings(el)

    expect(onUpdateSettings).not.toHaveBeenCalled()
    const error = el.querySelector('#settings-threshold-error')
    expect(error.classList.contains('hidden')).toBe(false)
    expect(error.textContent).toContain('ganze Zahl')
  })

  it('rejects a zero threshold', () => {
    const onUpdateSettings = vi.fn()
    const el = render({ onUpdateSettings })

    el.querySelector('#settings-threshold').value = '0'
    submitSettings(el)

    expect(onUpdateSettings).not.toHaveBeenCalled()
    expect(el.querySelector('#settings-threshold-error').classList.contains('hidden')).toBe(false)
  })

  it('saves an integer absolute threshold with the mode', () => {
    const onUpdateSettings = vi.fn()
    const el = render({ onUpdateSettings })

    el.querySelector('#settings-threshold').value = '3'
    submitSettings(el)

    expect(onUpdateSettings).toHaveBeenCalledWith(
      expect.objectContaining({ thresholdMode: 'absolute', threshold: 3 })
    )
  })
})

describe('configView club form', () => {
  const club = { id: 'club-1', name: 'SW', minDistance: 60, maxDistance: 110, unit: 'yd' }

  function submitClub(el) {
    el.querySelector('#club-form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  }

  it('labels the add flow "Hinzufügen" and keeps it for a new club', () => {
    const onSaveClub = vi.fn()
    const el = render({ onSaveClub })

    expect(el.querySelector('#save-club').textContent).toBe('Hinzufügen')

    el.querySelector('#club-name').value = 'SW'
    el.querySelector('#club-min').value = '60'
    el.querySelector('#club-max').value = '110'
    submitClub(el)

    expect(onSaveClub).toHaveBeenCalledWith(expect.objectContaining({ id: undefined, name: 'SW' }))
    expect(el.querySelector('#save-club').textContent).toBe('Hinzufügen')
  })

  it('switches to "Speichern" while editing an existing club and back afterwards', () => {
    const onSaveClub = vi.fn()
    const el = render({ clubs: [club], onSaveClub })

    el.querySelector('.btn-edit').click()
    expect(el.querySelector('#club-name').value).toBe('SW')
    expect(el.querySelector('#save-club').textContent).toBe('Speichern')

    el.querySelector('#club-max').value = '120'
    submitClub(el)

    expect(onSaveClub).toHaveBeenCalledWith(expect.objectContaining({ id: 'club-1', maxDistance: 120 }))
    expect(el.querySelector('#club-id').value).toBe('')
    expect(el.querySelector('#save-club').textContent).toBe('Hinzufügen')
  })

  it('keeps unchanged club distances and stored unit when editing in meters', () => {
    const yardClub = { id: 'pw-1', name: 'PW', minDistance: 100, maxDistance: 135, unit: 'yd' }
    const onSaveClub = vi.fn()
    const el = render({
      clubs: [yardClub],
      settings: {
        unit: 'm',
        thresholdMode: 'absolute',
        threshold: 5,
        thresholdUnit: 'm',
        serverUrl: 'http://wedge.internal',
        voiceEnabled: false,
      },
      onSaveClub,
    })

    el.querySelector('.btn-edit').click()
    expect(el.querySelector('#club-min').value).toBe('91')
    expect(el.querySelector('#club-max').value).toBe('123')
    submitClub(el)

    expect(onSaveClub).toHaveBeenCalledWith({
      id: 'pw-1',
      name: 'PW',
      minDistance: 100,
      maxDistance: 135,
      unit: 'yd',
    })
  })

  it('converts a changed displayed distance back to the stored unit', () => {
    const yardClub = { id: 'pw-1', name: 'PW', minDistance: 100, maxDistance: 135, unit: 'yd' }
    const onSaveClub = vi.fn()
    const el = render({
      clubs: [yardClub],
      settings: {
        unit: 'm',
        thresholdMode: 'absolute',
        threshold: 5,
        thresholdUnit: 'm',
        serverUrl: 'http://wedge.internal',
        voiceEnabled: false,
      },
      onSaveClub,
    })

    el.querySelector('.btn-edit').click()
    el.querySelector('#club-max').value = '124'
    submitClub(el)

    expect(onSaveClub).toHaveBeenCalledWith({
      id: 'pw-1',
      name: 'PW',
      minDistance: 100,
      maxDistance: 136,
      unit: 'yd',
    })
  })
})

describe('configView sync settings', () => {
  it('renders sync off by default with local-first and 30 days', () => {
    const el = render()

    expect(el.querySelector('#settings-sync-enabled').checked).toBe(false)
    expect(el.querySelector('#settings-storage-mode').value).toBe('local-first')
    expect(el.querySelector('#settings-retention-days').value).toBe('30')
    expect(el.querySelector('#settings-server').value).toBe('http://wedge.internal')
    expect(el.querySelector('#sync-status').textContent).toContain('Ausstehend: 0')
    expect(el.querySelector('#sync-status').textContent).toContain('noch keiner')
    expect(el.querySelector('#sync-now').disabled).toBe(true)
  })

  it('always renders the sync result and status nodes the in-place updaters patch', () => {
    // app.js patches #sync-test-result/#sync-status in place and must not
    // re-render as a fallback – so these nodes exist in every settings render,
    // even before the first connection test (empty text is fine).
    const el = render()

    expect(el.querySelector('#sync-test-result')).not.toBeNull()
    expect(el.querySelector('#sync-test-result').textContent).toBe('')
    expect(el.querySelector('#sync-status')).not.toBeNull()
    expect(el.querySelector('#sync-status').textContent).toContain('Ausstehend: 0')
  })

  it('saves toggle, URL, secret, storage mode and retention', () => {
    const onUpdateSettings = vi.fn()
    const el = render({ onUpdateSettings })

    el.querySelector('#settings-sync-enabled').checked = true
    el.querySelector('#settings-server').value = 'https://sync.example.test'
    el.querySelector('#settings-sync-secret').value = 'top-secret'
    el.querySelector('#settings-storage-mode').value = 'minimal-local'
    el.querySelector('#settings-retention-days').value = '60'
    submitSettings(el)

    expect(onUpdateSettings).toHaveBeenCalledWith(
      expect.objectContaining({
        syncEnabled: true,
        serverUrl: 'https://sync.example.test',
        syncSecret: 'top-secret',
        storageMode: 'minimal-local',
        retentionDays: 60,
      })
    )
  })

  it('rejects a negative or fractional retention window', () => {
    const onUpdateSettings = vi.fn()
    const el = render({ onUpdateSettings })

    for (const value of ['-1', '2.5', '']) {
      el.querySelector('#settings-retention-days').value = value
      submitSettings(el)
    }

    expect(onUpdateSettings).not.toHaveBeenCalled()
    expect(el.querySelector('#settings-retention-error').classList.contains('hidden')).toBe(false)
  })

  it('passes the current form values to the connection test', () => {
    const onTestSyncConnection = vi.fn()
    const el = render({ onTestSyncConnection })

    el.querySelector('#settings-server').value = 'https://sync.example.test'
    el.querySelector('#settings-sync-secret').value = 'secret'
    el.querySelector('#test-connection').click()

    expect(onTestSyncConnection).toHaveBeenCalledWith({
      serverUrl: 'https://sync.example.test',
      syncSecret: 'secret',
    })
  })

  it('shows pending count, last sync and test result; enables the manual button when on', () => {
    const el = render({
      pendingCount: 3,
      settings: {
        unit: 'yd',
        thresholdMode: 'absolute',
        threshold: 5,
        thresholdUnit: 'm',
        serverUrl: 'https://sync.example.test',
        syncEnabled: true,
        lastSyncAt: '2026-11-27T10:30:00.000Z',
        lastSyncCount: 4,
      },
      syncTestResult: { ok: true, message: 'Server erreichbar.' },
      onTestSyncConnection: vi.fn(),
      onSyncNow: vi.fn(),
    })

    expect(el.querySelector('#sync-status').textContent).toContain('Ausstehend: 3')
    expect(el.querySelector('#sync-status').textContent).toContain('4 Datensätze')
    expect(el.querySelector('#sync-test-result').textContent).toContain('erreichbar')
    expect(el.querySelector('#settings-sync-enabled').checked).toBe(true)
    expect(el.querySelector('#sync-now').disabled).toBe(false)
  })
})

describe('configView CSV export', () => {
  it('offers an export-all button and confirms a successful export', async () => {
    const onExportAll = vi.fn(() =>
      Promise.resolve({ ok: true, fileName: 'wedge-all-sessions-2026-11-28.csv', rowCount: 4 })
    )
    const el = render({ onExportAll })

    const button = el.querySelector('#export-all-csv')
    expect(button).not.toBeNull()
    expect(button.textContent).toBe('Alle exportieren')

    button.click()

    await vi.waitFor(() => {
      if (el.querySelector('#export-all-notice').textContent === '') {
        throw new Error('notice not rendered yet')
      }
    })
    expect(onExportAll).toHaveBeenCalledTimes(1)
    const notice = el.querySelector('#export-all-notice')
    expect(notice.classList.contains('hidden')).toBe(false)
    expect(notice.textContent).toContain('4 Zeilen')
    expect(notice.textContent).toContain('wedge-all-sessions-2026-11-28.csv')
  })

  it('shows a hint instead of a download when no session exists', async () => {
    const onExportAll = vi.fn(() => Promise.resolve({ ok: false, reason: 'no-sessions', rowCount: 0 }))
    const el = render({ onExportAll })

    el.querySelector('#export-all-csv').click()

    await vi.waitFor(() => {
      if (el.querySelector('#export-all-notice').textContent === '') {
        throw new Error('notice not rendered yet')
      }
    })
    expect(el.querySelector('#export-all-notice').textContent).toContain('Keine Sessions vorhanden')
  })

  it('shows an error hint when the export fails', async () => {
    const onExportAll = vi.fn(() => Promise.reject(new Error('IndexedDB gesperrt')))
    const el = render({ onExportAll })

    el.querySelector('#export-all-csv').click()

    await vi.waitFor(() => {
      if (el.querySelector('#export-all-notice').textContent === '') {
        throw new Error('notice not rendered yet')
      }
    })
    expect(el.querySelector('#export-all-notice').textContent).toContain('Export fehlgeschlagen')
  })
})

describe('configView server CSV export', () => {
  const configured = {
    unit: 'yd',
    thresholdMode: 'absolute',
    threshold: 5,
    thresholdUnit: 'm',
    serverUrl: 'https://sync.example.test',
    syncEnabled: true,
    syncSecret: 'secret',
  }

  it('hides the button while sync is not configured', () => {
    const el = render()
    expect(el.querySelector('#export-server-csv')).toBeNull()

    const enabledWithoutSecret = render({
      settings: { ...configured, syncSecret: '' },
    })
    expect(enabledWithoutSecret.querySelector('#export-server-csv')).toBeNull()

    const disabled = render({ settings: { ...configured, syncEnabled: false } })
    expect(disabled.querySelector('#export-server-csv')).toBeNull()
  })

  it('shows the button once sync is configured', () => {
    const el = render({ settings: configured })

    const button = el.querySelector('#export-server-csv')
    expect(button).not.toBeNull()
    expect(button.textContent).toBe('Vom Server exportieren')
  })

  it('triggers the server export and confirms the downloaded file', async () => {
    const onExportServer = vi.fn(() =>
      Promise.resolve({ ok: true, fileName: 'wedge-server-all-sessions-2026-11-28.csv' })
    )
    const el = render({ settings: configured, onExportServer })

    el.querySelector('#export-server-csv').click()

    await vi.waitFor(() => {
      const notice = el.querySelector('#export-server-notice')
      if (notice.textContent === 'Lade Server-Export …' || notice.textContent === '') {
        throw new Error('notice not rendered yet')
      }
    })
    expect(onExportServer).toHaveBeenCalledTimes(1)
    const notice = el.querySelector('#export-server-notice')
    expect(notice.classList.contains('hidden')).toBe(false)
    expect(notice.classList.contains('error')).toBe(false)
    expect(notice.textContent).toContain('wedge-server-all-sessions-2026-11-28.csv')
    expect(el.querySelector('#export-server-csv').disabled).toBe(false)
  })

  it('shows a readable error and no success notice when the server export fails', async () => {
    const onExportServer = vi.fn(() =>
      Promise.reject(new Error('Export nicht autorisiert (401) – Shared Secret prüfen.'))
    )
    const el = render({ settings: configured, onExportServer })

    el.querySelector('#export-server-csv').click()

    await vi.waitFor(() => {
      if (el.querySelector('#export-server-notice').textContent.startsWith('Lade')) {
        throw new Error('notice not rendered yet')
      }
    })
    const notice = el.querySelector('#export-server-notice')
    expect(notice.classList.contains('error')).toBe(true)
    expect(notice.textContent).toContain('Export fehlgeschlagen')
    expect(notice.textContent).toContain('nicht autorisiert')
    expect(el.querySelector('#export-server-csv').disabled).toBe(false)
  })
})
