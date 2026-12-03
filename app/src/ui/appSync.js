import { t } from '../i18n/index.js'
import { getSettings, updateSettings } from '../repos/settingsRepo.js'
import { syncNow, testConnection } from '../sync/syncService.js'
import { runRetentionCleanup } from '../sync/retention.js'
import { discoverAuthMode } from '../auth/authService.js'

/**
 * Sync glue for the settings screen and the automatic triggers.
 *
 * The module owns the sync result/error state transitions; the visible lines
 * are patched in place by the injected updaters, because rebuilding the
 * settings form would revert what the user just typed.
 *
 * @param {{
 *   state: object,
 *   render: () => void,
 *   setSyncError: (message: string) => void,
 *   countPendingRecords: () => Promise<number>,
 *   updateSyncTestResultInPlace: () => void,
 *   updateSyncStatusInPlace: () => void,
 *   updateAuthSectionInPlace: () => void,
 * }} options
 */
export function createSyncController({
  state,
  render,
  setSyncError,
  countPendingRecords,
  updateSyncTestResultInPlace,
  updateSyncStatusInPlace,
  updateAuthSectionInPlace,
}) {
  /** Connection test of the settings form (the result line is patched in place). */
  async function handleTestSyncConnection({ serverUrl, syncSecret }) {
    state.syncTestResult = { ok: null, message: t('sync.testing') }
    // Patch the result line in place instead of re-rendering: a full render
    // rebuilt the settings form from the stored settings, which reverted a
    // server URL the user had just typed and dropped the focus – after a
    // failing test (e.g. a typo) the user had to re-enter everything.
    updateSyncTestResultInPlace()
    try {
      await testConnection({
        serverUrl,
        syncSecret,
        authMode: state.settings?.authMode,
        sessionToken: state.account?.token,
      })
      // The server is the single source of truth for the auth mode. The
      // credential block is patched in place (never a full render), so the
      // typed URL and the focus survive the switch.
      const mode = await discoverAuthMode(serverUrl)
      if (mode !== (state.settings?.authMode === 'multi' ? 'multi' : 'single')) {
        state.settings = await updateSettings({ authMode: mode })
        updateAuthSectionInPlace?.()
      }
      const signInRequired = mode === 'multi' && !state.account?.token
      state.syncTestResult = {
        ok: true,
        message: signInRequired
          ? t('sync.serverReachableSignIn')
          : t('sync.serverReachable'),
      }
      // A successful connection test is a successful server contact – the
      // retention rules may now run (they are still gated by "minimal-local").
      if (state.settings?.syncEnabled) {
        await runRetentionCleanup({ settings: state.settings })
      }
    } catch (error) {
      state.syncTestResult = { ok: false, message: error.message }
    }
    state.pendingCount = await countPendingRecords()
    updateSyncTestResultInPlace()
    updateSyncStatusInPlace()
  }

  /** Runs one sync attempt and renders its outcome as a banner/status. */
  async function runSyncTrigger() {
    if (state.syncing) return
    if (!navigator.onLine) {
      state.syncResult = { status: 'offline', message: t('errors.sync.offline') }
      if (state.view === 'config') render()
      return
    }

    state.syncing = true
    state.syncResult = null
    state.syncError = null
    // A fresh attempt is a fresh occurrence: an earlier dismissal must not
    // swallow its result.
    state.dismissedError = null
    if (state.view === 'config') render()

    try {
      const result = await syncNow()
      state.syncResult = result
      if (result.status === 'error') {
        setSyncError(result.message)
      } else {
        state.syncError = null
        state.dismissedError = null
      }
    } catch (error) {
      setSyncError(error instanceof Error ? error.message : String(error))
    } finally {
      state.syncing = false
      state.settings = await getSettings()
      state.pendingCount = await countPendingRecords()
      // Render regardless of the current view so a sync error becomes a
      // visible banner (e.g. right after a session ended in the stats view).
      render()
    }
  }

  /**
   * Auto triggers (app open, session end) only run when sync is enabled,
   * the device is online and pending records exist. The manual button calls
   * with `force: true` and always contacts the server (also for an empty batch,
   * which is the successful contact the retention cleanup needs).
   */
  async function maybeAutoSync({ force = false } = {}) {
    if (!state.settings?.syncEnabled) {
      if (force) {
        state.syncResult = { status: 'disabled', message: t('sync.disabled') }
        if (state.view === 'config') render()
      }
      return
    }
    if (!navigator.onLine) {
      if (force) {
        state.syncResult = { status: 'offline', message: t('errors.sync.offline') }
        if (state.view === 'config') render()
      }
      return
    }
    if (!force) {
      const pending = await countPendingRecords()
      state.pendingCount = pending
      if (pending === 0) {
        if (state.view === 'config') render()
        return
      }
    }
    await runSyncTrigger()
  }

  /** Dismissed banner of an earlier attempt is cleared before a forced retry. */
  function retrySync() {
    state.dismissedError = null
    void maybeAutoSync({ force: true })
  }

  return { handleTestSyncConnection, maybeAutoSync, retrySync }
}
