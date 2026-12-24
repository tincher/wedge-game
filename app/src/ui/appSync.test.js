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
  probeAuthMode: vi.fn(),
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
  const updateAuthSectionInPlace = vi.fn()
  const updateSyncTestResultInPlace = vi.fn()
  const controller = createSyncController({
    state,
    render: vi.fn(),
    setSyncError,
    countPendingRecords: vi.fn(() => Promise.resolve(pending)),
    reloadData,
    updateSyncTestResultInPlace,
    updateSyncStatusInPlace: vi.fn(),
    updateAuthSectionInPlace,
  })
  return {
    state,
    controller,
    order,
    setSyncError,
    reloadData,
    updateAuthSectionInPlace,
    updateSyncTestResultInPlace,
  }
}

beforeEach(() => {
  vi.clearAllMocks()
  Object.defineProperty(navigator, 'onLine', { value: true, configurable: true })
  syncService.pullSnapshot.mockResolvedValue({ status: 'success', restored: RESTORED })
  syncService.syncNow.mockResolvedValue({ status: 'success', count: 0 })
  syncService.testConnection.mockResolvedValue(true)
  authService.discoverAuthMode.mockResolvedValue('multi')
  authService.probeAuthMode.mockResolvedValue('multi')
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

describe('auth-mode discovery on connect', () => {
  it('discovers the stored server mode at boot without a secret or a test', async () => {
    const { controller, state, updateAuthSectionInPlace } = setup({
      state: {
        settings: { syncEnabled: true, serverUrl: SERVER, authMode: 'single' },
        account: null,
      },
    })

    expect(await controller.discoverStoredServerAuthMode()).toBe('multi')

    // One public request with the URL only – no secret argument at all.
    expect(authService.probeAuthMode).toHaveBeenCalledWith(SERVER)
    expect(authService.probeAuthMode.mock.calls[0][1]).toBeUndefined()
    expect(syncService.testConnection).not.toHaveBeenCalled()
    // The stored URL's mode is the one that may be persisted.
    expect(state.settings.authMode).toBe('multi')
    expect(updateAuthSectionInPlace).toHaveBeenCalled()
  })

  it('does nothing at boot when sync is not configured', async () => {
    const { controller } = setup({
      state: { settings: { syncEnabled: false, serverUrl: SERVER, authMode: 'single' } },
    })

    expect(await controller.discoverStoredServerAuthMode()).toBeNull()
    expect(authService.probeAuthMode).not.toHaveBeenCalled()
  })

  it('keeps the mode of a typed URL as a live override and persists nothing', async () => {
    const { controller, state } = setup({
      state: {
        settings: { syncEnabled: true, serverUrl: 'https://stored.example.test', authMode: 'single' },
        account: null,
      },
    })

    expect(await controller.discoverServerAuthMode({ serverUrl: 'https://typed.example.test/' })).toBe(
      'multi'
    )

    expect(authService.probeAuthMode).toHaveBeenCalledWith('https://typed.example.test')
    expect(state.discoveredAuthMode).toEqual({
      serverUrl: 'https://typed.example.test',
      mode: 'multi',
    })
    // The stored mode belongs to the stored server and is not rewritten by a
    // draft the user may still discard.
    expect(state.settings.authMode).toBe('single')
  })

  it('keeps the stored mode and stays silent when the server has no answer', async () => {
    authService.probeAuthMode.mockResolvedValue(null)
    const { controller, state, updateAuthSectionInPlace } = setup({
      state: {
        settings: { syncEnabled: true, serverUrl: SERVER, authMode: 'multi' },
        account: null,
      },
    })

    expect(await controller.discoverServerAuthMode({ serverUrl: SERVER })).toBeNull()
    expect(state.settings.authMode).toBe('multi')
    // The area is patched to "not reachable" – no banner, no status line and
    // no stored-mode change (the stored `multi` stays visible).
    expect(state.authProbe).toEqual({ serverUrl: SERVER, status: 'unavailable' })
    expect(updateAuthSectionInPlace).toHaveBeenCalled()
    expect(state.syncTestResult).toBeNull()
    expect(syncService.testConnection).not.toHaveBeenCalled()
  })

  it('marks the probe as checking while the answer is on its way', async () => {
    let resolveProbe
    authService.probeAuthMode.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveProbe = resolve
        })
    )
    const { controller, state, updateAuthSectionInPlace } = setup({
      state: {
        settings: { syncEnabled: true, serverUrl: SERVER, authMode: null },
        account: null,
      },
    })

    const discovery = controller.discoverServerAuthMode({ serverUrl: SERVER })
    expect(state.authProbe).toEqual({ serverUrl: SERVER, status: 'pending' })
    expect(updateAuthSectionInPlace).toHaveBeenCalled()

    resolveProbe('single')
    expect(await discovery).toBe('single')
    expect(state.authProbe).toBeNull()
    // The neutral default was resolved by the answer and is now known.
    expect(state.settings.authMode).toBe('single')
  })

  it('keeps an unknown mode neutral, without a sync or a test, offline', async () => {
    Object.defineProperty(navigator, 'onLine', { value: false, configurable: true })
    const { controller, state, updateAuthSectionInPlace } = setup({
      state: {
        settings: { syncEnabled: true, serverUrl: SERVER, authMode: null },
        account: null,
      },
    })

    expect(await controller.discoverServerAuthMode({ serverUrl: SERVER })).toBeNull()
    expect(authService.probeAuthMode).not.toHaveBeenCalled()
    expect(state.settings.authMode).toBeNull()
    expect(state.authProbe).toEqual({ serverUrl: SERVER, status: 'offline' })
    expect(updateAuthSectionInPlace).toHaveBeenCalled()
  })

  it('makes no request while offline', async () => {
    Object.defineProperty(navigator, 'onLine', { value: false, configurable: true })
    const { controller } = setup({
      state: { settings: { syncEnabled: true, serverUrl: SERVER, authMode: 'single' } },
    })

    expect(await controller.discoverServerAuthMode({ serverUrl: SERVER })).toBeNull()
    expect(authService.probeAuthMode).not.toHaveBeenCalled()
  })

  it('ignores a URL that is not usable', async () => {
    const { controller } = setup()

    expect(await controller.discoverServerAuthMode({ serverUrl: 'not a url' })).toBeNull()
    expect(authService.probeAuthMode).not.toHaveBeenCalled()
  })

  it('applies only the answer of the newest typed URL', async () => {
    let resolveOld
    authService.probeAuthMode
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveOld = resolve
          })
      )
      .mockResolvedValueOnce('single')
    const { controller, state } = setup({
      state: {
        settings: { syncEnabled: true, serverUrl: SERVER, authMode: 'single' },
        account: null,
      },
    })

    const oldUrl = 'https://alt.example.test'
    const newUrl = 'https://neu.example.test'
    const first = controller.discoverServerAuthMode({ serverUrl: oldUrl })
    const second = controller.discoverServerAuthMode({ serverUrl: newUrl })

    expect(await second).toBe('single')
    resolveOld('multi')
    expect(await first).toBeNull()
    expect(state.discoveredAuthMode).toEqual({ serverUrl: newUrl, mode: 'single' })
  })

  it('announces the sign-in on the explicit save of a multi server', async () => {
    authService.probeAuthMode.mockResolvedValue('multi')
    const { controller, state, updateSyncTestResultInPlace } = setup({
      state: {
        settings: { syncEnabled: true, serverUrl: SERVER, authMode: 'single' },
        account: null,
      },
    })

    expect(
      await controller.discoverServerAuthMode({ serverUrl: SERVER, announceSignIn: true })
    ).toBe('multi')

    // The stored URL's mode is persisted, so the next push takes the account
    // gate instead of the shared-secret path.
    expect(state.settings.authMode).toBe('multi')
    expect(state.syncTestResult).toEqual({
      ok: true,
      message: 'Server erreichbar – Anmeldung erforderlich.',
    })
    expect(updateSyncTestResultInPlace).toHaveBeenCalled()
  })

  it('stays silent on the explicit save of a single server', async () => {
    authService.probeAuthMode.mockResolvedValue('single')
    const { controller, state, updateSyncTestResultInPlace } = setup({
      state: {
        settings: { syncEnabled: true, serverUrl: SERVER, authMode: 'single' },
        account: null,
      },
    })

    await controller.discoverServerAuthMode({ serverUrl: SERVER, announceSignIn: true })

    expect(state.syncTestResult).toBeNull()
    expect(updateSyncTestResultInPlace).not.toHaveBeenCalled()
  })

  it('stays silent on the explicit save when the probe has no answer', async () => {
    authService.probeAuthMode.mockResolvedValue(null)
    const { controller, state, updateSyncTestResultInPlace } = setup({
      state: {
        settings: { syncEnabled: true, serverUrl: SERVER, authMode: 'single' },
        account: null,
      },
    })

    expect(
      await controller.discoverServerAuthMode({ serverUrl: SERVER, announceSignIn: true })
    ).toBeNull()

    expect(state.settings.authMode).toBe('single')
    expect(state.syncTestResult).toBeNull()
    expect(updateSyncTestResultInPlace).not.toHaveBeenCalled()
  })

  it('waits for a running mode probe before a sync picks a credential', async () => {
    let resolveProbe
    authService.probeAuthMode.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveProbe = resolve
        })
    )
    const { controller } = setup({ pending: 1 })

    const probing = controller.discoverServerAuthMode({ serverUrl: SERVER })
    const syncing = controller.maybeAutoSync()
    await new Promise((resolve) => setTimeout(resolve, 0))

    // Nothing was sent while the mode was still unknown.
    expect(syncService.syncNow).not.toHaveBeenCalled()

    resolveProbe('multi')
    await probing
    await syncing

    expect(syncService.syncNow).toHaveBeenCalledWith({ pull: false })
  })
})

describe('manual sync failure focus request', () => {
  it('requests focus for a manual failure, never for an automatic one', async () => {
    syncService.syncNow.mockResolvedValue({
      status: 'error',
      message: 'Sync refused: check server URL and secret. Data stays local.',
    })
    const { controller, state } = setup({
      pending: 1,
      state: { view: 'config', configScreen: 'sync' },
    })

    await controller.maybeAutoSync({ force: true, pull: true, focusOnFailure: true })
    expect(state.focusSyncErrorBanner).toBe(true)

    state.focusSyncErrorBanner = false
    await controller.maybeAutoSync()
    expect(state.focusSyncErrorBanner).toBe(false)
  })

  it('marks a retry failure as a fresh focus request', async () => {
    syncService.syncNow.mockResolvedValue({
      status: 'error',
      message: 'Sync refused: check server URL and secret. Data stays local.',
    })
    const { controller, state } = setup({
      pending: 1,
      state: { view: 'config', configScreen: 'sync' },
    })

    controller.retrySync()
    await vi.waitFor(() => expect(state.focusSyncErrorBanner).toBe(true))
  })
})
