import { describe, it, expect, vi } from 'vitest'
import { renderStatsView } from './statsView.js'

function makeShot(overrides = {}) {
  return {
    id: 'shot-1',
    sessionId: 'session-1',
    clubId: 'club-1',
    clubName: 'SW',
    targetDistance: 75,
    actualDistance: 73,
    unit: 'yd',
    mode: 'carry',
    createdAt: new Date().toISOString(),
    ...overrides,
  }
}

function render(props) {
  return renderStatsView({
    session: { id: 'session-1', clubName: 'SW' },
    shots: [makeShot()],
    settings: { unit: 'yd', threshold: 5, thresholdUnit: 'yd' },
    onNewSession: vi.fn(),
    onConfig: vi.fn(),
    onUpdateShot: vi.fn(),
    onDeleteShot: vi.fn(),
    ...props,
  })
}

describe('statsView', () => {
  it('renders stats and the shots list', () => {
    const el = render()
    expect(el.textContent).toContain('Session-Zusammenfassung')
    expect(el.textContent).toContain('75 yd')
    expect(el.textContent).toContain('73 yd')
  })

  it('calls onDeleteShot when delete is clicked', () => {
    const onDeleteShot = vi.fn()
    const el = render({ onDeleteShot })
    el.querySelector('[data-action="delete"]').click()
    expect(onDeleteShot).toHaveBeenCalledWith('shot-1')
  })

  it('switches to edit mode and calls onUpdateShot when saved', () => {
    const onUpdateShot = vi.fn()
    const el = render({ onUpdateShot })

    el.querySelector('[data-action="edit"]').click()
    const input = el.querySelector('.shot-edit-input')
    expect(input).not.toBeNull()

    input.value = '78'
    el.querySelector('[data-action="save"]').click()

    expect(onUpdateShot).toHaveBeenCalledWith('shot-1', { actualDistance: 78 })
  })

  it('reverts to display mode when edit is cancelled', () => {
    const el = render()

    el.querySelector('[data-action="edit"]').click()
    const input = el.querySelector('.shot-edit-input')
    input.value = '99'
    el.querySelector('[data-action="cancel"]').click()

    expect(el.querySelector('.shot-edit-input')).toBeNull()
    expect(el.textContent).toContain('73 yd')
  })
})
