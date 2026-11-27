import { describe, it, expect, vi, afterEach } from 'vitest'
import { renderSetupView } from './setupView.js'

const club = { id: 'club-1', name: 'SW', minDistance: 60, maxDistance: 110, unit: 'yd' }

function render(overrides = {}) {
  return renderSetupView({
    clubs: [club],
    settings: { unit: 'yd', thresholdMode: 'absolute', threshold: 5, thresholdUnit: 'm' },
    onStartSession: vi.fn(),
    onOpenConfig: vi.fn(),
    onOpenSessions: vi.fn(),
    ...overrides,
  })
}

function start(el) {
  el.querySelector('#start-session').click()
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('setupView tolerance override', () => {
  it('pre-fills the settings default in the session unit', () => {
    const el = render()

    expect(el.querySelector('#tolerance-mode').value).toBe('absolute')
    // 5 m displayed in yards (rounded for the input) …
    expect(el.querySelector('#tolerance-value').value).toBe('5')
    expect(el.querySelector('#tolerance-unit').textContent).toBe('yd')
  })

  it('passes null when the absolute default is unchanged so the exact value is used', () => {
    const onStartSession = vi.fn()
    const el = render({ onStartSession })

    start(el)

    expect(onStartSession).toHaveBeenCalledWith(
      expect.objectContaining({ toleranceMode: 'absolute', tolerance: null })
    )
  })

  it('passes a changed absolute value in the session unit', () => {
    const onStartSession = vi.fn()
    const el = render({ onStartSession })

    el.querySelector('#tolerance-value').value = '6'
    start(el)

    expect(onStartSession).toHaveBeenCalledWith(
      expect.objectContaining({ toleranceMode: 'absolute', tolerance: 6 })
    )
  })

  it('pre-fills and passes a percent default', () => {
    const onStartSession = vi.fn()
    const el = render({
      onStartSession,
      settings: { unit: 'yd', thresholdMode: 'percent', threshold: 7.5, thresholdUnit: 'm' },
    })

    expect(el.querySelector('#tolerance-mode').value).toBe('percent')
    expect(el.querySelector('#tolerance-value').value).toBe('7.5')
    expect(el.querySelector('#tolerance-unit').textContent).toBe('%')

    start(el)

    expect(onStartSession).toHaveBeenCalledWith(
      expect.objectContaining({ toleranceMode: 'percent', tolerance: 7.5 })
    )
  })

  it('allows switching the mode for this session only', () => {
    const onStartSession = vi.fn()
    const el = render({ onStartSession })

    const mode = el.querySelector('#tolerance-mode')
    mode.value = 'percent'
    mode.dispatchEvent(new Event('change'))
    expect(el.querySelector('#tolerance-unit').textContent).toBe('%')

    el.querySelector('#tolerance-value').value = '12'
    start(el)

    expect(onStartSession).toHaveBeenCalledWith(
      expect.objectContaining({ toleranceMode: 'percent', tolerance: 12 })
    )
  })

  it('rejects a non-integer absolute override', () => {
    const onStartSession = vi.fn()
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => {})
    const el = render({ onStartSession })

    el.querySelector('#tolerance-value').value = '5.5'
    start(el)

    expect(onStartSession).not.toHaveBeenCalled()
    expect(alert).toHaveBeenCalled()
  })
})
