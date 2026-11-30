/**
 * Derived label and status texts of the settings screen: unit names, the
 * threshold summary and hint, and the sync/voice status lines.
 *
 * The status texts are shared with the in-place updaters in `app.js`: a running
 * voice download or connection test patches exactly one line instead of
 * re-rendering (and thereby resetting) the whole settings screen.
 */
import { getVoiceStateLabel, VOICE_STATES } from '../voice/voiceStates.js'

const UNIT_LABELS = { yd: 'Yards', m: 'Meter' }
// Dative form for hint sentences ("in Metern gespeichert").
const UNIT_LABELS_DATIVE = { yd: 'Yards', m: 'Metern' }

/** Display name of a distance unit, e.g. "Yards". */
export function unitLabel(unit) {
  return UNIT_LABELS[unit] ?? unit
}

function unitLabelDative(unit) {
  return UNIT_LABELS_DATIVE[unit] ?? unitLabel(unit)
}

/** Index summary of the threshold, e.g. "Toleranz 5 yd" or "Toleranz 7 %". */
export function thresholdSummary(settings) {
  const mode = settings?.thresholdMode ?? 'absolute'
  const threshold = settings?.threshold ?? 5
  // An absolute threshold is entered in the display unit; `thresholdUnit`
  // follows it (see settingsRepo), so the summary always names that unit.
  const unit = settings?.unit ?? 'yd'
  return mode === 'percent' ? `Toleranz ${threshold} %` : `Toleranz ${threshold} ${unit}`
}

/**
 * Hint under the threshold field. An absolute value is entered and stored in
 * the active display unit; switching the unit keeps the number and only moves
 * the unit (no conversion on the settings screen).
 */
export function thresholdHintText({ mode, unit }) {
  if (mode === 'percent') {
    return 'Ein Schlag zählt als Treffer, wenn seine Abweichung höchstens der Toleranz entspricht. Gilt als Default für neue Sessions: prozentual als Anteil der Ziel-Distanz.'
  }
  return `Ein Schlag zählt als Treffer, wenn seine Abweichung höchstens der Toleranz entspricht. Gilt als Default für neue Sessions: absolut in ${unitLabelDative(unit)} – wie deine Anzeige-Einheit.`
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
    return 'Deaktiviert'
  }
  if (!status || status.state === VOICE_STATES.IDLE || status.state === 'uninitialized') {
    return 'Nicht geladen'
  }
  if (status.state === VOICE_STATES.LOADING) {
    const pct = Math.round((status.progress ?? 0) * 100)
    return `Wird geladen … ${pct}%`
  }
  if (status.state === VOICE_STATES.ERROR) {
    return `Fehler: ${status.error ?? 'Laden fehlgeschlagen'}`
  }
  if (status.state === 'ready') {
    return 'Bereit'
  }
  return getVoiceStateLabel(status.state)
}

/** Text of the connection-test result line. */
export function getSyncTestResultText(syncTestResult) {
  return syncTestResult?.message ?? ''
}

function formatSyncDate(isoString) {
  if (!isoString) return null
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return null
  return date.toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' })
}

/** Text of the sync status line (pending count, last sync, last result). */
export function getSyncStatusText({ pendingCount = 0, settings, syncResult } = {}) {
  const lastSyncDate = formatSyncDate(settings?.lastSyncAt)
  const lastSyncText = lastSyncDate
    ? `Letzter Sync: ${lastSyncDate} (${settings?.lastSyncCount ?? 0} Datensätze)`
    : 'Letzter Sync: noch keiner'
  const pendingText = `Ausstehend: ${pendingCount} ${pendingCount === 1 ? 'Datensatz' : 'Datensätze'}`
  const syncResultText = syncResult?.message ?? ''
  return `${pendingText} · ${lastSyncText}${syncResultText ? ` · ${syncResultText}` : ''}`
}
