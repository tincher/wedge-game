import { t } from '../i18n/index.js'
import { getSettings, updateSettings } from '../repos/settingsRepo.js'
import { pullSnapshot, syncNow, testConnection } from '../sync/syncService.js'
import { normalizeServerUrl } from '../sync/httpClient.js'
import { runRetentionCleanup } from '../sync/retention.js'
import { discoverAuthMode, probeAuthMode } from '../auth/authService.js'

/**
 * Sync glue for the settings screen and the automatic triggers.
 *
 * The module owns the sync result/error state transitions; the visible lines
 * are patched in place by the injected updaters, because rebuilding the
 * settings form would revert what the user just typed.
 *
 * Pull restore (from `pull-restore-sync`) hangs off this controller: a sign-in,
 * a successful connection test and the manual "sync now" pull the server
 * snapshot before pushing, while the automatic triggers (app open, session end)
 * only push – a plain app start never contacts the server for a restore.
 *
 * @param {{
 *   state: object,
 *   render: () => void,
 *   setSyncError: (message: string) => void,
 *   countPendingRecords: () => Promise<number>,
 *   reloadData?: () => Promise<void>,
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
  reloadData,
  updateSyncTestResultInPlace,
  updateSyncStatusInPlace,
  updateAuthSectionInPlace,
}) {
  /**
   * Pulls the snapshot and merges it locally. Success refreshes the loaded
   * clubs/settings so a restored bag is visible without a reload; failures are
   * returned for the caller to report.
   */
  async function runPull(options = {}) {
    const result = await pullSnapshot(options)
    if (result.status === 'success') await reloadData?.()
    return result
  }

  // Only the newest auth-mode probe may apply its answer: a typed URL
  // supersedes a boot-time probe, and a slow answer for an older URL must never
  // flip the credential block back under the user.
  let authModeProbeSeq = 0
  // The probe that is currently deciding the mode. A sync waits for it before it
  // picks a bearer, so a just-saved or just-typed multi server can never be
  // synced with the shared secret in the milliseconds before the answer lands.
  let pendingAuthModeProbe = null

  /**
   * Applies a discovered mode to the credential block.
   *
   * The setting that may be persisted is `authMode` only, and only when the
   * probed URL is the stored one: the mode of a URL the user is still typing
   * stays a live override (`state.discoveredAuthMode`) so leaving the settings
   * without saving cannot leave a wrong mode behind for another server.
   * Nothing is re-rendered – the credential block is patched in place, which
   * keeps the typed URL and the focus.
   */
  async function applyDiscoveredAuthMode(baseUrl, mode) {
    state.discoveredAuthMode = { serverUrl: baseUrl, mode }
    if (normalizeServerUrl(state.settings?.serverUrl) === baseUrl) {
      // An unknown mode (`null`, the neutral default) is resolved by the
      // answer, so a fresh installation turns into a known `single`/`multi`.
      const current = state.settings?.authMode ?? null
      if (mode !== current) state.settings = await updateSettings({ authMode: mode })
    }
    updateAuthSectionInPlace?.()
  }

  /**
   * Discovers the auth mode of a server URL without a secret, without saving
   * and without a successful connection test – the endpoint is public, so this
   * is the earliest point to know whether a shared secret is even the right
   * credential. A probe without a usable answer changes nothing and stays
   * silent; an offline device makes no request at all.
   *
   * @param {{serverUrl?: string, announceSignIn?: boolean}} [options]
   *   `announceSignIn` is the explicit-save case: a `multi` answer for a
   *   signed-out account says so on the connection line, because the user just
   *   asked to connect and the next step is the sign-in.
   * @returns {Promise<'single'|'multi'|null>} the applied mode, or `null`
   */
  function discoverServerAuthMode(options = {}) {
    const discovery = runAuthModeDiscovery(options)
    // A sync waits for this whole flow (probe and persistence), not only the
    // request: after the answer it must read the mode that was just applied.
    pendingAuthModeProbe = discovery
    const clear = () => {
      if (pendingAuthModeProbe === discovery) pendingAuthModeProbe = null
    }
    discovery.then(clear, clear)
    return discovery
  }

  /** The probe-and-apply flow behind `discoverServerAuthMode`. */
  async function runAuthModeDiscovery({ serverUrl, announceSignIn = false } = {}) {
    const baseUrl = normalizeServerUrl(serverUrl)
    if (!baseUrl) return null
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      // Offline: no request, but the neutral area says why it stays neutral.
      state.authProbe = { serverUrl: baseUrl, status: 'offline' }
      updateAuthSectionInPlace?.()
      return null
    }
    const sequence = ++authModeProbeSeq
    // The neutral credential area shows "checking" while the answer is on its
    // way; it only matters while the mode is still unknown.
    state.authProbe = { serverUrl: baseUrl, status: 'pending' }
    updateAuthSectionInPlace?.()
    const mode = await probeAuthMode(baseUrl)
    if (sequence !== authModeProbeSeq) return null
    if (!mode) {
      // No usable answer (unreachable, older server, unexpected body): the mode
      // stays unknown (or as stored) and the area says it is not reachable.
      state.authProbe = { serverUrl: baseUrl, status: 'unavailable' }
      updateAuthSectionInPlace?.()
      return null
    }
    state.authProbe = null
    await applyDiscoveredAuthMode(baseUrl, mode)
    if (announceSignIn && mode === 'multi' && !state.account?.token) {
      // The user just connected and the next step is the sign-in: say it on the
      // result line (patched in place, no form rebuild).
      state.syncTestResult = { ok: true, message: t('sync.serverReachableSignIn') }
      updateSyncTestResultInPlace?.()
    }
    return mode
  }

  /**
   * Boot: discover the stored server's mode as soon as sync is configured, so a
   * `multi` server shows the sign-in gate on the first visit to the sync screen
   * instead of the shared-secret field. Fire-and-forget and online-only: a
   * plain app start (no configured server, offline) stays fully local.
   */
  async function discoverStoredServerAuthMode() {
    if (!state.settings?.syncEnabled) return null
    return discoverServerAuthMode({ serverUrl: state.settings?.serverUrl })
  }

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
      // typed URL and the focus survive the switch. Only the stored URL's mode
      // is persisted here; a typed URL keeps its answer as the live override.
      const mode = await discoverAuthMode(serverUrl)
      const baseUrl = normalizeServerUrl(serverUrl)
      if (baseUrl) await applyDiscoveredAuthMode(baseUrl, mode)
      const signInRequired = mode === 'multi' && !state.account?.token
      state.syncTestResult = {
        ok: true,
        message: signInRequired
          ? t('sync.serverReachableSignIn')
          : t('sync.serverReachable'),
      }
      if (!signInRequired) {
        // A successful test is an explicit server contact, so it restores right
        // away (restore in `single` mode after entering URL + secret). It pulls
        // with the values from the form, not the stored ones: they do not have
        // to be saved first. A failure shows in the status line – the test
        // itself only claims that the server is reachable.
        const pulled = await runPull({
          serverUrl,
          syncSecret,
          authMode: mode,
          sessionToken: state.account?.token,
        })
        state.syncResult = pulled.status === 'error' ? pulled : null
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
  async function runSyncTrigger({ pull = false, focusOnFailure = false } = {}) {
    if (state.syncing) return
    if (!navigator.onLine) {
      state.syncResult = { status: 'offline', message: t('errors.sync.offline') }
      if (state.view === 'config') render()
      return
    }
    // A mode probe that is still running (boot, typed URL, explicit save)
    // decides which bearer is valid. Waiting for the whole flow keeps the first
    // contact with a just-saved multi server off the shared-secret path and its
    // misleading 401.
    if (pendingAuthModeProbe) {
      try {
        await pendingAuthModeProbe
      } catch {
        // A failed discovery keeps the stored mode; the sync rules decide.
      }
    }

    state.syncing = true
    state.syncResult = null
    state.syncError = null
    // A fresh attempt is a fresh occurrence: an earlier dismissal must not
    // swallow its result.
    state.dismissedError = null
    if (state.view === 'config') render()

    let failed = false
    try {
      const result = await syncNow({ pull })
      state.syncResult = result
      if (result.status === 'error') {
        failed = true
        setSyncError(result.message)
      } else {
        state.syncError = null
        state.dismissedError = null
      }
      // Restored records were merged into the database: re-read the loaded
      // collections so the next screen shows them.
      if (result.restored) await reloadData?.()
    } catch (error) {
      failed = true
      setSyncError(error instanceof Error ? error.message : String(error))
    } finally {
      state.syncing = false
      state.settings = await getSettings()
      state.pendingCount = await countPendingRecords()
      // One-shot request for the render that mounts a fresh failure banner:
      // only a manual sync/retry asks to focus it, automatic syncs never steal
      // the user's focus.
      state.focusSyncErrorBanner = Boolean(focusOnFailure && failed)
      // Render regardless of the current view so a sync error becomes a
      // visible banner (e.g. right after a session ended in the stats view).
      render()
    }
  }

  /**
   * Restore after a sign-in (magic link at boot or passkey in the settings).
   *
   * The pull runs first and is part of the explicit sign-in, so it does not
   * depend on the sync switch; the following push keeps its gate and only sends
   * local pending records (a fresh device has none).
   */
  async function handleSignedIn() {
    const pulled = await runPull()
    state.pendingCount = await countPendingRecords()
    if (pulled.status === 'error') {
      setSyncError(pulled.message)
      updateSyncStatusInPlace()
      if (state.view === 'config') render()
      return
    }
    updateSyncStatusInPlace()
    await maybeAutoSync()
  }

  /**
   * Auto triggers (app open, session end) only run when sync is enabled,
   * the device is online and pending records exist. The manual button calls
   * with `force: true` and always contacts the server (also for an empty batch,
   * which is the successful contact the retention cleanup needs); it also pulls
   * first, which makes it the manual restore.
   */
  async function maybeAutoSync({ force = false, pull = false, focusOnFailure = false } = {}) {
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
    await runSyncTrigger({ pull, focusOnFailure })
  }

  /** Dismissed banner of an earlier attempt is cleared before a forced retry. */
  function retrySync() {
    state.dismissedError = null
    void maybeAutoSync({ force: true, pull: true, focusOnFailure: true })
  }

  return {
    discoverServerAuthMode,
    discoverStoredServerAuthMode,
    handleTestSyncConnection,
    handleSignedIn,
    maybeAutoSync,
    retrySync,
  }
}
