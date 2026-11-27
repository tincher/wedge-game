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
