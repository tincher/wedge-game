import { t, changeLanguage } from '../i18n/index.js'
import { createClub, updateClub, deleteClub, restoreClub } from '../repos/clubsRepo.js'
import { updateSettings } from '../repos/settingsRepo.js'
import {
  renderConfigView,
  hasSyncDraft,
  refreshSwitchStates,
  focusClubRow,
} from './configView.js'
import { captureConfigDraft, restoreConfigDraft } from './configDraft.js'
import { buildAuthViewModel } from './configSyncAccountView.js'
import { normalizeServerUrl } from '../sync/httpClient.js'
import {
  persistDraftOnInput,
  readDraft,
  clearDraft,
  clearDraftFields as clearPersistedDraftFields,
} from './settingsDraftStorage.js'
import { exportAllSessionsCsv } from '../export/csvExportService.js'
import { exportServerCsv } from '../export/serverCsvExportService.js'
import { downloadVoiceModel, deleteVoiceModel, getAsrStatus } from '../voice/asr.js'
import { getVoiceModel } from '../voice/voiceStates.js'

// sessionStorage scope of the settings draft (see settingsDraftStorage.js).
const SETTINGS_DRAFT_SCOPE = 'settings'

// Undo window for a deleted club (in-memory only; a reload drops it).
const UNDO_WINDOW_MS = 5000

// Maps a settings key to the field id whose draft is cleared after a successful
// save. Drafts are never cleared on render or screen change – only on save.
const SETTING_FIELD_IDS = {
  unit: 'settings-unit',
  language: 'settings-language',
  thresholdMode: 'settings-threshold-mode',
  threshold: 'settings-threshold',
  voiceEnabled: 'settings-voice-enabled',
  serverUrl: 'settings-server',
  syncEnabled: 'settings-sync-enabled',
  syncSecret: 'settings-sync-secret',
  storageMode: 'settings-storage-mode',
  retentionDays: 'settings-retention-days',
}

const CLUB_DRAFT_IDS = ['club-name', 'club-min', 'club-max', 'club-id']

/**
 * Wiring of the settings screen: the persisted draft, the club bag, the
 * settings handlers and the screen's navigation.
 *
 * The draft store is what makes an async render harmless while the user is
 * typing: the live fields are captured before a render and restored after the
 * view was built, and only a successful save clears them.
 *
 * @param {{
 *   state: object,
 *   container: Element,
 *   render: (options?: object) => void,
 *   run: (promise: Promise<any>) => Promise<any>,
 *   setError: (message: string) => void,
 *   router: object,
 *   data: object,
 *   voice: object,
 *   sync: object,
 *   account: object,
 * }} options
 */
export function createConfigScreen({
  state,
  container,
  render,
  run,
  setError,
  router,
  data,
  voice,
  sync,
  account,
}) {
  let undoTimer = null

  // A full reload is a navigation: render() never runs, so the in-memory draft
  // cannot survive it. The sessionStorage mirror (settingsDraftStorage.js) is
  // written debounced on every settings edit. Seed its payload into the
  // persistent in-memory store so every sub-screen restores its own fields -
  // after a reload the index is built first and holds none of them.
  const reloadDraft = readDraft(SETTINGS_DRAFT_SCOPE)
  if (reloadDraft) {
    for (const [id, value] of Object.entries(reloadDraft)) {
      state.configDraft.fields[id] =
        typeof value === 'boolean' ? { id, checked: value } : { id, value }
    }
  }

  // Mirror settings edits into sessionStorage (debounced, plus a pagehide
  // flush) so a navigation does not lose the draft. One listener on the
  // container covers every render of every settings sub-screen.
  const configDraftPersistence = persistDraftOnInput(SETTINGS_DRAFT_SCOPE, container, {
    isActive: () => state.view === 'config',
  })

  /**
   * Leaving the settings area dismisses the draft (it is not a save): the
   * mirror and the in-memory store are dropped, so a later visit shows the
   * stored settings again. Back from a sub-screen to the index keeps it.
   */
  function dropDraft() {
    configDraftPersistence.cancel()
    clearDraft(SETTINGS_DRAFT_SCOPE)
    state.configDraft = { fields: {}, focus: null }
  }

  function clearDraftFields(ids) {
    for (const id of ids) delete state.configDraft.fields[id]
  }

  /**
   * A successful save (autosave or explicit) drops exactly the fields it
   * persisted - the in-memory store and the sessionStorage mirror, so a reload
   * cannot resurrect an older value. Drafts of other groups survive.
   */
  function clearSettingsDraft(ids) {
    clearDraftFields(ids)
    // Cancel the debounce first: a pending write would re-add the saved value.
    configDraftPersistence.cancel()
    clearPersistedDraftFields(SETTINGS_DRAFT_SCOPE, ids)
  }

  function clearDraftFieldsForSettings(updates) {
    clearSettingsDraft(
      Object.keys(updates).map((key) => SETTING_FIELD_IDS[key]).filter(Boolean)
    )
  }

  /**
   * Captures what the user has typed right before a render rebuilds the
   * settings screen from the *stored* settings. Without it any async render – an
   * auto sync finishing in the background, an error – would revert the fields
   * and drop the focus.
   */
  function captureLiveDraft() {
    // A screen change removes the current fields right after this, and its
    // debounced mirror write may still be pending. Flush now so the values of
    // the screen being left survive a navigation or reload. Screens without
    // fields (index, Daten) have nothing to preserve and must not write an
    // empty payload.
    const mountedConfig = container.querySelector?.('.config-view')
    if (mountedConfig?.querySelector?.('input, select, textarea')) {
      configDraftPersistence.flush()
    }
    const live = captureConfigDraft(container)
    if (live) {
      for (const field of live.fields) state.configDraft.fields[field.id] = field
      if (live.focus) state.configDraft.focus = live.focus
    }
  }

  function handleBagUiChange(partial) {
    state.bagUi = { ...state.bagUi, ...partial }
  }

  function handleClubDraftChange({ name, min, max }) {
    state.configDraft.fields['club-name'] = { id: 'club-name', value: name }
    state.configDraft.fields['club-min'] = { id: 'club-min', value: min }
    state.configDraft.fields['club-max'] = { id: 'club-max', value: max }
  }

  async function handleSaveClub(club) {
    await run(
      (async () => {
        const saved = club.id
          ? await updateClub(club.id, club)
          : await createClub({ ...club, unit: state.settings.unit })
        await data.loadData()
        state.bagUi = { form: 'closed', editingId: null, confirmDeleteId: null }
        clearSettingsDraft(CLUB_DRAFT_IDS)
        render({ skipDraftCapture: true })
        // The saved row is the visible result of the save: focus it instead of
        // dropping the focus to <body> (fallback: the add action).
        if (!focusClubRow(container, saved?.id)) {
          container.querySelector?.('#add-club')?.focus({ preventScroll: true })
        }
      })()
    )
  }

  async function handleDeleteClub(id) {
    await run(
      (async () => {
        const club = state.clubs.find((c) => c.id === id)
        await deleteClub(id)
        await data.loadData()
        state.bagUi = { form: 'closed', editingId: null, confirmDeleteId: null }
        if (club) {
          state.undoClub = club
          if (undoTimer) clearTimeout(undoTimer)
          undoTimer = setTimeout(() => {
            state.undoClub = null
            undoTimer = null
            if (state.view === 'config' && state.configScreen === 'clubs') render()
          }, UNDO_WINDOW_MS)
        }
        render()
        // The delete removed its own trigger; the undo action is the next
        // sensible target for a keyboard user.
        container.querySelector?.('#undo-delete')?.focus()
      })()
    )
  }

  async function handleUndoDelete() {
    await run(
      (async () => {
        if (!state.undoClub) return
        if (undoTimer) {
          clearTimeout(undoTimer)
          undoTimer = null
        }
        const club = state.undoClub
        state.undoClub = null
        await restoreClub(club)
        await data.loadData()
        render()
        focusClubRow(container, club.id)
      })()
    )
  }

  async function handleUpdateSettings(updates) {
    await run(
      (async () => {
        // A save of the URL whose mode was just discovered persists that mode
        // with it; other fields keep the stored mode.
        const effective = withDiscoveredAuthMode(updates)
        state.settings = await updateSettings(effective)
        clearDraftFieldsForSettings(effective)
        // Confirm in place instead of re-rendering: the freshly rendered live
        // region would be replaced and the focus would fall to <body> again.
        const view = container.querySelector?.('.config-view')
        if (view?.markSyncSaved) {
          view.markSyncSaved(state.settings)
        }
        // The explicit save is the connection. Enabling sync against a server
        // the app has never talked to must not leave the credential block on the
        // shared-secret path: probe the public mode right after the save. Only
        // `multi` speaks up (sign-in required); `single`, an offline device and
        // a probe without a usable answer stay silent and change nothing.
        if (effective.serverUrl !== undefined && state.settings?.syncEnabled) {
          void sync.discoverServerAuthMode({
            serverUrl: state.settings.serverUrl,
            announceSignIn: true,
          })
        }
      })()
    )
  }

  /**
   * Adds the mode discovered for the URL being saved (`state.discoveredAuthMode`)
   * so the credential block is right on the next visit without another probe.
   * A mode found for a different, unsaved URL is never written.
   */
  function withDiscoveredAuthMode(updates) {
    if (!updates || updates.serverUrl === undefined) return updates
    const url = normalizeServerUrl(updates.serverUrl)
    const discovered = state.discoveredAuthMode
    if (url && discovered && discovered.serverUrl === url) {
      return { ...updates, authMode: discovered.mode }
    }
    return updates
  }

  // Autosave (unit/threshold/voice) updates the stored settings without a
  // re-render, so the focus and the typed draft stay intact while typing. The
  // index summary refreshes on the next navigation (render from state.settings).
  async function handleAutosaveSettings(updates) {
    try {
      state.settings = await updateSettings(updates)
      clearDraftFieldsForSettings(updates)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
      render()
      throw err
    }
  }

  async function handleToggleVoiceEnabled(enabled) {
    await run(
      (async () => {
        state.settings = await updateSettings({ voiceEnabled: enabled })
        clearSettingsDraft(['settings-voice-enabled'])
        if (enabled) {
          // Enabling is the explicit request to load the speech stack. In the
          // E2E mock the model is mocked away, but the runtime still has to be
          // there, otherwise hands-free listening would never start.
          if (window.__E2E_VOICE_MOCK__) {
            voice.setIdle()
            voice.ensureRuntime()
          } else {
            voice.loadModelInBackground()
          }
        } else {
          // Patch the status line in place; no re-render, so the voice screen
          // (and its "Gespeichert" feedback) keeps its nodes.
          voice.setIdle()
        }
      })()
    )
  }

  /**
   * Downloaded model keys. In E2E the voice mock owns the list so specs can
   * simulate "none loaded", "one loaded" and "both loaded" without a network.
   */
  function loadedVoiceModelKeys() {
    if (
      typeof window !== 'undefined' &&
      window.__E2E_VOICE_MOCK__ &&
      Array.isArray(window.__E2E_VOICE_MODELS__)
    ) {
      return window.__E2E_VOICE_MODELS__
    }
    return Array.isArray(state.settings?.voiceModels) ? state.settings.voiceModels : []
  }

  /** Settings as the UI should see them (E2E model mock overrides the list). */
  function settingsForUi() {
    if (
      typeof window !== 'undefined' &&
      window.__E2E_VOICE_MOCK__ &&
      Array.isArray(window.__E2E_VOICE_MODELS__)
    ) {
      return { ...state.settings, voiceModels: [...window.__E2E_VOICE_MODELS__] }
    }
    return state.settings
  }

  /**
   * Persists an explicit language choice and applies it immediately. The
   * `languageChanged` listener re-renders the mounted screen; the confirmation
   * belongs to the new screen, because the old settings DOM is gone.
   */
  async function handleChangeLanguage(language) {
    await run(
      (async () => {
        await updateSettings({ language })
        state.settings = { ...state.settings, language }
        clearSettingsDraft([SETTING_FIELD_IDS.language])
        await changeLanguage(language)
        const savedEl = container.querySelector?.('#unit-saved')
        if (savedEl) savedEl.textContent = t('common.saved')
      })()
    )
  }

  async function persistVoiceModelKeys(keys) {
    state.settings = await updateSettings({ voiceModels: keys })
    if (
      typeof window !== 'undefined' &&
      window.__E2E_VOICE_MOCK__ &&
      Array.isArray(window.__E2E_VOICE_MODELS__)
    ) {
      window.__E2E_VOICE_MODELS__ = [...keys]
    }
  }

  /** Patches one model row in place while its download reports progress. */
  function updateVoiceModelProgressInPlace(key, progress) {
    const row = container.querySelector?.(`[data-voice-model="${key}"]`)
    if (!row) return
    const statusEl = row.querySelector?.(`[data-voice-status="${key}"]`)
    if (statusEl) {
      const model = getVoiceModel(key)
      const size = `${Math.round((model?.approxSize ?? 0) / 1_000_000)} MB`
      statusEl.textContent =
        typeof progress === 'number'
          ? t('config.voice.modelLoading', { percent: Math.round(progress * 100) })
          : t('config.voice.modelLoaded', { size })
      statusEl.classList.add('is-loading')
    }
    const bar = row.querySelector?.('.voice-model-progress')
    if (bar) bar.value = Math.round(progress * 100)
  }

  /** Explicit download from the settings model list (never implicit). */
  async function handleDownloadVoiceModel(key) {
    const model = getVoiceModel(key)
    if (!model || typeof state.voiceDownloads[key] === 'number') return
    state.voiceDownloads = { ...state.voiceDownloads, [key]: 0 }
    render()
    try {
      const result = await downloadVoiceModel(key, (progress) => {
        state.voiceDownloads[key] = progress
        updateVoiceModelProgressInPlace(key, progress)
      })
      if (!result?.success) {
        throw new Error(result?.error || t('errors.voice.downloadFailed'))
      }
      const next = loadedVoiceModelKeys().filter((loadedKey) => loadedKey !== key)
      next.push(key)
      await persistVoiceModelKeys(next)
      delete state.voiceDownloads[key]
      state.voiceDownloads = { ...state.voiceDownloads }
      render()
    } catch (error) {
      delete state.voiceDownloads[key]
      state.voiceDownloads = { ...state.voiceDownloads }
      setError(error instanceof Error ? error.message : String(error))
      render()
      // Put focus on the freshly rendered alert banner (the visible result)
      // instead of letting it fall back to <body>.
      const banner = container.querySelector?.('.error-banner')
      if (banner) {
        try {
          banner.focus({ preventScroll: true })
        } catch {
          banner.focus?.()
        }
        banner.scrollIntoView?.({ block: 'nearest' })
      }
    }
  }

  /** Deletes one downloaded model; a loaded model is dropped as well. */
  async function handleDeleteVoiceModel(key) {
    await run(
      (async () => {
        await deleteVoiceModel(key)
        const next = loadedVoiceModelKeys().filter((loadedKey) => loadedKey !== key)
        await persistVoiceModelKeys(next)
        voice.setIdle()
        render()
      })()
    )
  }

  async function openIndex() {
    await router.navigate({ view: 'config', configScreen: 'index' })
  }

  function navigate(screen) {
    return router.navigate({ view: 'config', configScreen: screen })
  }

  function back() {
    if (state.configScreen === 'index') {
      // Returns to the screen the settings were opened from; the draft is
      // dropped by applyRoute when the config area is left.
      return router.back({ view: state.configBackTarget })
    }
    return router.back({ view: 'config', configScreen: 'index' })
  }

  /**
   * Live account state of the sync screen. The credential block re-renders
   * itself in place after a mode discovery or a sign-in, so this reads the
   * current state instead of the props captured at mount time.
   */
  function buildAuthState(options = {}) {
    return buildAuthViewModel({
      authMode: activeAuthMode(),
      account: state.account,
      pendingCount: state.pendingCount,
      authUi: state.authUi,
      authProbe: currentAuthProbe(),
      secret: state.settings?.syncSecret,
      dirty: Boolean(options.dirty),
    })
  }

  /**
   * The mode the credential block renders. A mode discovered for the URL that
   * currently stands in the form wins (a server the user is typing before
   * saving); otherwise the stored mode decides. `null`/unknown means "neither
   * credential yet", until a probe answers. The discovery never writes the
   * stored mode for an unsaved URL, so a discarded draft cannot poison it.
   */
  function activeAuthMode() {
    const liveUrl = liveServerUrl()
    const discovered = state.discoveredAuthMode
    if (liveUrl && discovered?.serverUrl === liveUrl) return discovered.mode
    return state.settings?.authMode
  }

  /**
   * The probe that belongs to the URL in the form (typed or restored from the
   * draft). A probe for another URL never describes this one, so the neutral
   * area does not claim "checking" for a server the user is not on.
   */
  function currentAuthProbe() {
    const liveUrl = liveServerUrl()
    const probe = state.authProbe
    if (!probe) return null
    if (!liveUrl || probe.serverUrl !== liveUrl) return null
    return probe
  }

  /**
   * The server URL the sync form shows. A full render clears the container
   * before the view is rebuilt, so the captured draft is the fallback for the
   * URL the user typed – otherwise a background render would fall back to the
   * stored mode and show the secret field again until the next input.
   */
  function liveServerUrl() {
    const field = container.querySelector?.('#settings-server')
    if (field) return normalizeServerUrl(field.value)
    return normalizeServerUrl(state.configDraft?.fields?.['settings-server']?.value)
  }

  /** Props of the settings view for the current route. */
  function buildViewProps() {
    return {
      screen: state.configScreen,
      clubs: state.clubs,
      settings: settingsForUi(),
      voiceStatus: getAsrStatus(),
      voiceDownloads: state.voiceDownloads,
      pendingCount: state.pendingCount,
      syncTestResult: state.syncTestResult,
      syncResult: state.syncResult,
      syncing: state.syncing,
      bagUi: state.bagUi,
      undoClub: state.undoClub,
      authMode: state.settings?.authMode,
      account: state.account,
      authUi: state.authUi,
      buildAuthState,
      authHandlers: {
        onEmailChange: account.handleEmailChange,
        onCodeChange: account.handleCodeChange,
        onRequestMagicLink: account.handleRequestMagicLink,
        onVerifyCode: account.handleVerifyCode,
        onPasskeySignIn: account.handlePasskeySignIn,
        onAddPasskey: account.handleAddPasskey,
        onDismissPasskeyOffer: account.handleDismissPasskeyOffer,
        onSignOut: account.handleSignOut,
        onCancelSignOut: account.handleCancelSignOut,
        onSignOutConfirm: account.handleSignOutConfirm,
      },
      // The index reports the stored truth; "unsaved" only adds a marker
      // for a draft that actually differs (see hasSyncDraft).
      unsavedDrafts: {
        sync: hasSyncDraft(state.settings, state.configDraft.fields),
      },
      onSaveClub: handleSaveClub,
      onDeleteClub: handleDeleteClub,
      onUndoDelete: handleUndoDelete,
      onUpdateSettings: handleUpdateSettings,
      onAutosaveSettings: handleAutosaveSettings,
      onChangeLanguage: handleChangeLanguage,
      onToggleVoiceEnabled: handleToggleVoiceEnabled,
      onDownloadVoiceModel: handleDownloadVoiceModel,
      onDeleteVoiceModel: handleDeleteVoiceModel,
      onTestSyncConnection: sync.handleTestSyncConnection,
      onDiscoverAuthMode: sync.discoverServerAuthMode,
      onSyncNow: () =>
        sync.maybeAutoSync({
          force: true,
          pull: true,
          // Only the manual action on the sync screen requests focus on the
          // resulting sync-error banner (never auto/boot/session-end syncs).
          focusOnFailure: state.view === 'config' && state.configScreen === 'sync',
        }),
      onExportAll: exportAllSessionsCsv,
      onExportServer: () =>
        exportServerCsv({
          serverUrl: state.settings?.serverUrl,
          syncSecret: state.settings?.syncSecret,
          authMode: state.settings?.authMode,
          sessionToken: state.account?.token,
        }),
      onBack: back,
      onNavigate: navigate,
      onOpenPrivacy: () => router.navigate({ view: 'privacy' }),
      onBagUiChange: handleBagUiChange,
      onClubDraftChange: handleClubDraftChange,
    }
  }

  /** Re-applies the persistent draft after the view was rebuilt. */
  function restoreDraft() {
    restoreConfigDraft(container, {
      fields: Object.values(state.configDraft.fields),
      focus: state.configDraft.focus,
    })
    // Re-sync the threshold validation after a draft restore (an invalid
    // restored value shows its error again without scheduling a save).
    container.querySelector('.config-view')?.revalidateThreshold?.()
    // A restored sync draft (toggle/URL) must mark the form as unsaved.
    container.querySelector('.config-view')?.refreshSyncDirtyState?.()
    // `.checked` was restored without its ARIA twin; re-sync the switches.
    refreshSwitchStates(container)
  }

  /** Builds and mounts the settings screen for the current route. */
  function mount() {
    container.appendChild(renderConfigView(buildViewProps()))
    restoreDraft()
  }

  return {
    dropDraft,
    captureLiveDraft,
    mount,
    openIndex,
    navigate,
  }
}
