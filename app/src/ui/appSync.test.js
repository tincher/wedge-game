import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createSyncController } from './appSync.js'
import { updateSettings } from '../repos/settingsRepo.js'

// The triggers are the subject here: the network path itself is covered by
// syncService.test.js and pullService.test.js.
vi.mock('../sync/syncService.js', () => ({
  pullSnapshot: vi.fn(),
  syncNow: vi.fn(),
  testConnection: vi.fn(),
}))
vi.mock('../auth/authService.js', () => ({
  discoverAuthMode: vi.fn(),
}))

const syncService = await import('../sync/syncService.js')
const authService = await import('../auth/authService.js')

const SERVER = 'https://sync.example.test'
const RESTORED = { clubs: 1, sessions: 1, shots: 2, kept: 0 }

function setup({ state: stateOverrides = {}, pending = 0 } = {}) {
  const order = []
  const state = {
    view: 'setup',
    settings: { syncEnabled: true, serverUrl: SERVER, authMode: 'multi' },
    account: { token: 'session-token' },
    pendingCount: 0,
    syncResult: null,
    syncTestResult: null,
    syncing: false,
    ...stateOverrides,
  }
  const setSyncError = vi.fn()
  const reloadData = vi.fn(() => Promise.resolve())
  const controller = createSyncController({
    state,
    render: vi.fn(),
    setSyncError,
    countPendingRecords: vi.fn(() => Promise.resolve(pending)),
    reloadData,
    updateSyncTestResultInPlace: vi.fn(),
    updateSyncStatusInPlace: vi.fn(),
    updateAuthSectionInPlace: vi.fn(),
  })
  return { state, controller, order, setSyncError, reloadData }
}

beforeEach(() => {
  vi.clearAllMocks()
  Object.defineProperty(navigator, 'onLine', { value: true, configurable: true })
  syncService.pullSnapshot.mockResolvedValue({ status: 'success', restored: RESTORED })
  syncService.syncNow.mockResolvedValue({ status: 'success', count: 0 })
  syncService.testConnection.mockResolvedValue(true)
  authService.discoverAuthMode.mockResolvedValue('multi')
})

describe('restore triggers', () => {
  it('signing in pulls first and then pushes pending local records', async () => {
    const { controller, order, reloadData } = setup({ pending: 2 })
    syncService.pullSnapshot.mockImplementation(async () => {
      order.push('pull')
      return { status: 'success', restored: RESTORED }
    })
    syncService.syncNow.mockImplementation(async (options) => {
      order.push(`push:${options?.pull}`)
      return { status: 'success', count: 0 }
    })

    await controller.handleSignedIn()

    expect(order).toEqual(['pull', 'push:false'])
    // Restored records were merged: the loaded collections are re-read.
    expect(reloadData).toHaveBeenCalled()
  })

  it('signing in restores even with the sync switch off, but pushes nothing', async () => {
    const { controller } = setup({
      pending: 3,
      state: { settings: { serverUrl: SERVER, authMode: 'multi', syncEnabled: false } },
    })

    await controller.handleSignedIn()

    expect(syncService.pullSnapshot).toHaveBeenCalledTimes(1)
    expect(syncService.syncNow).not.toHaveBeenCalled()
  })

  it('a fresh sign-in without pending records does not push', async () => {
    const { controller } = setup({ pending: 0 })

    await controller.handleSignedIn()

    expect(syncService.pullSnapshot).toHaveBeenCalledTimes(1)
    expect(syncService.syncNow).not.toHaveBeenCalled()
  })

  it('reports a failed restore as the sync error', async () => {
    const { controller, state, setSyncError } = setup()
    syncService.pullSnapshot.mockResolvedValue({
      status: 'error',
      message: 'Server unreachable. Data stays local.',
    })

    await controller.handleSignedIn()

    expect(setSyncError).toHaveBeenCalledWith('Server unreachable. Data stays local.')
    expect(state.syncResult).toBeNull()
    expect(syncService.syncNow).not.toHaveBeenCalled()
  })

  it('a successful connection test in single mode pulls with the typed values', async () => {
    authService.discoverAuthMode.mockResolvedValue('single')
    const { controller } = setup({
      state: { settings: { syncEnabled: true, serverUrl: '', authMode: 'single' }, account: null },
    })

    await controller.handleTestSyncConnection({
      serverUrl: SERVER,
      syncSecret: 'typed-secret',
    })

    expect(syncService.pullSnapshot).toHaveBeenCalledWith({
      serverUrl: SERVER,
      syncSecret: 'typed-secret',
      authMode: 'single',
      sessionToken: undefined,
    })
    expect(syncService.syncNow).not.toHaveBeenCalled()
  })

  it('a connection test that still requires sign-in does not pull', async () => {
    authService.discoverAuthMode.mockResolvedValue('multi')
    const { controller } = setup({ state: { account: null } })

    await controller.handleTestSyncConnection({ serverUrl: SERVER, syncSecret: '' })

    expect(syncService.testConnection).toHaveBeenCalled()
    expect(syncService.pullSnapshot).not.toHaveBeenCalled()
  })

  it('a failed connection test never pulls', async () => {
    syncService.testConnection.mockRejectedValue(new Error('Server unreachable.'))
    const { controller } = setup()

    await controller.handleTestSyncConnection({ serverUrl: SERVER, syncSecret: '' })

    expect(syncService.pullSnapshot).not.toHaveBeenCalled()
  })

  it('the manual sync and the retry pull before they push', async () => {
    const { controller } = setup({ pending: 1 })
    // The controller re-reads the stored settings after each run.
    await updateSettings({ syncEnabled: true, serverUrl: SERVER })

    await controller.maybeAutoSync({ force: true, pull: true })
    expect(syncService.syncNow).toHaveBeenLastCalledWith({ pull: true })

    controller.retrySync()
    await vi.waitFor(() => expect(syncService.syncNow).toHaveBeenCalledTimes(2))
    expect(syncService.syncNow).toHaveBeenLastCalledWith({ pull: true })
  })

  it('the automatic triggers stay push-only', async () => {
    const { controller } = setup({ pending: 1 })

    await controller.maybeAutoSync()

    expect(syncService.syncNow).toHaveBeenCalledWith({ pull: false })
  })
})
