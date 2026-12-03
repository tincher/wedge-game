import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createModelController } from './appModels.js'
import { loadModelForClub } from '../models/modelService.js'

vi.mock('../models/modelService.js', () => ({
  loadModelForClub: vi.fn(),
}))

function makeState(overrides = {}) {
  return {
    view: 'setup',
    models: new Map(),
    modelLoading: null,
    modelNotice: null,
    ...overrides,
  }
}

const PAYLOAD = {
  club_id: 'club-1',
  unit: 'm',
  generated_at: '2026-11-30T12:00:00+00:00',
  sample_count: 42,
  weights: [{ distance: 80, weight: 1 }],
}

describe('createModelController', () => {
  beforeEach(() => {
    loadModelForClub.mockReset()
  })

  it('caches a successfully loaded model and clears the notice', async () => {
    const state = makeState({ modelNotice: { clubId: 'club-1', kind: 'notFound' } })
    const render = vi.fn()
    loadModelForClub.mockResolvedValue({
      status: 'loaded',
      model: { clubId: 'club-1', payload: PAYLOAD, fetchedAt: '2026-12-01T08:00:00.000Z' },
    })

    const controller = createModelController({ state, render })
    await controller.handleLoadModel('club-1')

    expect(loadModelForClub).toHaveBeenCalledWith('club-1')
    expect(controller.modelFor('club-1')).toEqual(PAYLOAD)
    expect(state.models.get('club-1')).toEqual(PAYLOAD)
    expect(state.modelLoading).toBeNull()
    expect(state.modelNotice).toBeNull()
    // One render for the running download, one for its result.
    expect(render).toHaveBeenCalledTimes(2)
  })

  it('keeps the cached model on a 404 and reports it as a localized notice', async () => {
    const existing = { ...PAYLOAD, sample_count: 7 }
    const state = makeState({ models: new Map([['club-1', existing]]) })
    loadModelForClub.mockResolvedValue({ status: 'not-found' })

    await createModelController({ state, render: vi.fn() }).handleLoadModel('club-1')

    expect(state.models.get('club-1')).toEqual(existing)
    expect(state.modelNotice).toEqual({ clubId: 'club-1', kind: 'notFound' })
  })

  it('keeps the cached model on a technical error and shows its English text', async () => {
    const existing = { ...PAYLOAD, sample_count: 7 }
    const state = makeState({ models: new Map([['club-1', existing]]) })
    const message = 'Server unreachable. The local model stays unchanged.'
    loadModelForClub.mockResolvedValue({ status: 'error', message })
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})

    await createModelController({ state, render: vi.fn() }).handleLoadModel('club-1')

    expect(state.models.get('club-1')).toEqual(existing)
    expect(state.modelNotice).toEqual({ clubId: 'club-1', kind: 'error', message })
    expect(consoleError).toHaveBeenCalledWith(message)
    consoleError.mockRestore()
  })

  it('ignores a second request while one download runs', async () => {
    const state = makeState({ modelLoading: 'club-1' })
    const controller = createModelController({ state, render: vi.fn() })

    await controller.handleLoadModel('club-1')
    expect(loadModelForClub).not.toHaveBeenCalled()
  })

  it('ignores a request without a club', async () => {
    const state = makeState()
    await createModelController({ state, render: vi.fn() }).handleLoadModel(null)
    expect(loadModelForClub).not.toHaveBeenCalled()
  })

  it('does not render a screen that is not the setup', async () => {
    const state = makeState({ view: 'stats' })
    loadModelForClub.mockResolvedValue({ status: 'not-found' })
    const render = vi.fn()

    await createModelController({ state, render }).handleLoadModel('club-1')

    expect(render).not.toHaveBeenCalled()
    expect(state.modelNotice).toEqual({ clubId: 'club-1', kind: 'notFound' })
  })

  it('reads models without a cached entry as absent', () => {
    const controller = createModelController({ state: makeState(), render: vi.fn() })
    expect(controller.modelFor('club-2')).toBeNull()
    expect(controller.modelFor(null)).toBeNull()
  })
})
