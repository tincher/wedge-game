/**
 * Derived label and status texts of the settings screen: unit names, the
 * threshold summary and hint, and the sync/voice status lines.
 *
 * The status texts are shared with the in-place updaters in `app.js`: a running
 * voice download or connection test patches exactly one line instead of
 * re-rendering (and thereby resetting) the whole settings screen.
 *
 * Everything is resolved at call time, so a language switch updates dates,
 * numbers and copy without a reload.
 */
import { i18n, t } from '../i18n/index.js'
import { formatDate } from '../i18n/format.js'
import { getVoiceStateLabel, VOICE_STATES } from '../voice/voiceStates.js'

/** The active language's endonym ("Deutsch" / "English"). */
export function languageName(language = i18n.language) {
  return t(`languages.${language === 'en' ? 'en' : 'de'}`)
}

/** Display name of a distance unit, e.g. "Yards". */
export function unitLabel(unit) {
  return t(unit === 'm' ? 'common.units.m' : 'common.units.yd')
}

function unitLabelDative(unit) {
  return t(unit === 'm' ? 'common.units.mDative' : 'common.units.ydDative')
}

/** Index summary of the threshold, e.g. "Toleranz 5 yd" or "Toleranz 7 %". */
export function thresholdSummary(settings) {
  const mode = settings?.thresholdMode ?? 'absolute'
  const threshold = settings?.threshold ?? 5
  // An absolute threshold is entered in the display unit; `thresholdUnit`
  // follows it (see settingsRepo), so the summary always names that unit.
  const unit = settings?.unit ?? 'yd'
  return mode === 'percent'
    ? t('config.unit.thresholdSummaryPercent', { threshold })
    : t('config.unit.thresholdSummary', { threshold, unit })
}

/**
 * Hint under the threshold field. An absolute value is entered and stored in
 * the active display unit; switching the unit keeps the number and only moves
 * the unit (no conversion on the settings screen).
 */
export function thresholdHintText({ mode, unit }) {
  if (mode === 'percent') {
    return t('config.unit.hintPercent')
  }
  return t('config.unit.hintAbsolute', { unit: unitLabelDative(unit) })
}

/**
 * Text of the voice model status line.
 *
 * The switch state wins over the ASR state: with voice input disabled the line
 * always reads "Deaktiviert", never "Bereit" (the recognizer may still report
 * ready from a previous session).
 */
export function getVoiceStatusText(status, settings) {
  if (!settings?.voiceEnabled) {
    return t('config.voice.statusDisabled')
  }
  if (!status || status.state === VOICE_STATES.IDLE || status.state === 'uninitialized') {
    return t('config.voice.statusNotLoaded')
  }
  if (status.state === VOICE_STATES.LOADING) {
    const pct = Math.round((status.progress ?? 0) * 100)
    return t('config.voice.statusLoading', { percent: pct })
  }
  if (status.state === VOICE_STATES.ERROR) {
    return t('errors.voice.status', {
      error: status.error ?? t('errors.voice.loadFailed'),
    })
  }
  if (status.state === 'ready') {
    return t('config.voice.statusReady')
  }
  return getVoiceStateLabel(status.state)
}

/**
 * Text of one model row in the voice settings list.
 * `progress` (0–1) means a download is running and wins over the loaded state.
 */
export function voiceModelStatusText(model, { loaded = false, progress = null } = {}) {
  if (typeof progress === 'number') {
    return t('config.voice.modelLoading', { percent: Math.round(progress * 100) })
  }
  if (loaded) {
    const size = `${Math.round((model?.approxSize ?? 0) / 1_000_000)} MB`
    return t('config.voice.modelLoaded', { size })
  }
  return t('config.voice.modelNotLoaded')
}

/** Text of the connection-test result line. */
export function getSyncTestResultText(syncTestResult) {
  return syncTestResult?.message ?? ''
}

function formatSyncDate(isoString) {
  if (!isoString) return null
  return formatDate(isoString) || null
}

/** Text of the sync status line (pending count, last sync, last result). */
export function getSyncStatusText({ pendingCount = 0, settings, syncResult } = {}) {
  const lastSyncDate = formatSyncDate(settings?.lastSyncAt)
  const lastSyncText = lastSyncDate
    ? t('config.sync.statusLastSync', {
        date: lastSyncDate,
        count: settings?.lastSyncCount ?? 0,
      })
    : t('config.sync.statusNoSync')
  const pendingText = t('config.sync.statusPending', { count: pendingCount })
  const syncResultText = syncResult?.message ?? ''
  return `${pendingText} · ${lastSyncText}${syncResultText ? ` · ${syncResultText}` : ''}`
}
