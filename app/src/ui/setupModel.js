/**
 * Model and validation rules of the pre-shot setup card: tolerance formatting,
 * club range conversion, the starting values of the card and the inline
 * validation before a session starts.
 *
 * Pure functions only – the card's DOM lives in `setupView.js`, which also
 * re-exports every name here for its existing callers. Messages are resolved at
 * call time from the active language (errors stay English in every language).
 */

import { t } from '../i18n/index.js'
import { formatNumber } from '../i18n/format.js'
import { convert, displayValue } from '../logic/units.js'

// The speech grammar only knows 1–250 (see voice-shot-entry): with voice input
// enabled a target outside that range could neither be announced nor
// recognized, so the card caps the range there. Without voice input the manual
// numpad drives the session and 1–999 is the usable range.
export const VOICE_RANGE_MAX = 250
export const MANUAL_RANGE_MAX = 999

const VALID_SETUP = { valid: true, field: null, message: '' }

/** Setup model of the card when no club exists. */
function setupWithoutClubs(toleranceBase) {
  return {
    empty: true,
    clubId: null,
    rangeMin: null,
    rangeMax: null,
    mode: 'carry',
    toleranceMode: toleranceBase.mode,
    tolerance: toleranceBase.value,
    toleranceBase,
    rangeBase: { min: null, max: null },
    origin: null,
  }
}

/**
 * Card model seeded from the last completed session (its club still exists).
 *
 * Club, mode and tolerance are taken over from the session. The range is always
 * the club's current configuration: the session's snapshot is history, and a
 * saved club change must reach the next session instead of being shadowed by
 * it. Session values live in the session's own unit; the card shows (and the
 * next session stores) the active display unit.
 */
function setupFromLastSession(lastSession, sessionClub, unit, toleranceBase) {
  const sessionUnit = lastSession.unit ?? unit
  const range = clubRangeInUnit(sessionClub, unit)
  const toleranceMode = lastSession.toleranceMode ?? toleranceBase.mode
  const tolerance =
    lastSession.tolerance == null
      ? toleranceBase.value
      : toleranceMode === 'percent'
        ? lastSession.tolerance
        : convert(lastSession.tolerance, lastSession.toleranceUnit ?? sessionUnit, unit)
  return {
    empty: false,
    clubId: sessionClub.id,
    rangeMin: range.min,
    rangeMax: range.max,
    mode: lastSession.mode ?? 'carry',
    toleranceMode,
    tolerance,
    // Baseline of the marker: what the card was seeded with. "zurücksetzen"
    // restores the settings default (see renderSetupView).
    toleranceBase: { mode: toleranceMode, value: tolerance },
    rangeBase: range,
    origin: 'last-session',
  }
}

/** Card model seeded from a club and the settings tolerance default. */
function setupFromClub(club, unit, toleranceBase) {
  const range = clubRangeInUnit(club, unit)
  return {
    empty: false,
    clubId: club.id,
    rangeMin: range.min,
    rangeMax: range.max,
    mode: 'carry',
    toleranceMode: toleranceBase.mode,
    tolerance: toleranceBase.value,
    toleranceBase,
    rangeBase: range,
    origin: 'club',
  }
}

/** Error key of one range bound, by its field label ("min" / "max"). */
function boundKey(label, suffix) {
  return `errors.form.${label.toLowerCase()}${suffix}`
}

/**
 * Parses one range bound. The error names the input that must receive the
 * focus and carries the localized inline message.
 */
function parseRangeBound(raw, label) {
  const field = `range-${label.toLowerCase()}`
  const parsed = parseNumberInput(raw)
  if (!parsed.ok) {
    const message =
      parsed.reason === 'empty' ? t('errors.form.minMaxEmpty') : t(boundKey(label, 'Integer'))
    return { error: { valid: false, field, message } }
  }
  if (!Number.isInteger(parsed.value)) {
    return { error: { valid: false, field, message: t(boundKey(label, 'Integer')) } }
  }
  if (parsed.value <= 0) {
    return { error: { valid: false, field, message: t(boundKey(label, 'Positive')) } }
  }
  return { value: parsed.value }
}

/** Validation of the tolerance field after the range passed. */
function validateTolerance({ toleranceMode, toleranceRaw }) {
  const tolerance = parseNumberInput(toleranceRaw)
  if (!tolerance.ok) {
    return {
      valid: false,
      field: 'tolerance',
      message:
        tolerance.reason === 'empty'
          ? t('errors.form.toleranceEmpty')
          : t('errors.form.toleranceNumber'),
    }
  }
  if (tolerance.value <= 0) {
    return { valid: false, field: 'tolerance', message: t('errors.form.tolerancePositive') }
  }
  if (toleranceMode === 'absolute' && !Number.isInteger(tolerance.value)) {
    return { valid: false, field: 'tolerance', message: t('errors.form.toleranceInteger') }
  }
  return VALID_SETUP
}

/**
 * Number part of {@link formatToleranceValue} (for an input's value).
 *
 * @param {number} value
 * @returns {string}
 */
export function formatToleranceNumber(value) {
  return formatNumber(value, { maximumFractionDigits: 1 })
}

/**
 * Parses one field value. Accepts a decimal comma as a decimal separator
 * (`12,5` → 12.5) and never drops it – a comma must not turn 12,5 into 125.
 *
 * @param {unknown} raw
 * @returns {{ ok: true, value: number } | { ok: false, reason: 'empty'|'format' }}
 */
export function parseNumberInput(raw) {
  const text = String(raw ?? '').trim()
  if (text === '') return { ok: false, reason: 'empty' }
  if (!/^\d+([.,]\d+)?$/.test(text)) return { ok: false, reason: 'format' }
  const value = Number(text.replace(',', '.'))
  if (!Number.isFinite(value)) return { ok: false, reason: 'format' }
  return { ok: true, value }
}

/**
 * Tolerance for display, at most one decimal place. `displayValue` rounds to
 * whole numbers and would show "5 yd" for the stored 5.47 yd default – a
 * silent 9 % offset against what the session really uses.
 *
 * @param {number} value
 * @param {'yd'|'m'|'%'} unit
 * @returns {string} e.g. "5,5 yd", "5 yd", "7,5 %"
 */
export function formatToleranceValue(value, unit) {
  const formatted = formatToleranceNumber(value)
  if (formatted === '') return ''
  return unit === '%' ? `${formatted} %` : `${formatted} ${unit}`
}

/**
 * The card's tolerance text ("5,5 yd" / "7,5 %"). An empty value means the
 * user switched the mode and has to enter the value again.
 *
 * @param {{ mode: string, value: number|null|undefined|'', unit: 'yd'|'m' }} setup
 * @returns {string}
 */
export function toleranceDisplayText({ mode, value, unit }) {
  if (value === null || value === undefined || value === '') return ''
  return formatToleranceValue(value, mode === 'percent' ? '%' : unit)
}

/**
 * Settings default converted exactly into the session/display unit. Absolute
 * values are stored in `thresholdUnit` (session-tolerance semantics); only
 * percent values are unit-independent.
 *
 * @param {object|null} settings
 * @returns {{ mode: string, value: number }}
 */
export function settingsToleranceBase(settings) {
  const unit = settings?.unit ?? 'yd'
  const mode = settings?.thresholdMode ?? 'absolute'
  const threshold = Number(settings?.threshold ?? 5)
  const thresholdUnit = settings?.thresholdUnit ?? 'm'
  return {
    mode,
    value: mode === 'percent' ? threshold : convert(threshold, thresholdUnit, unit),
  }
}

/**
 * Stored club range in the display unit (whole numbers, like the numpad).
 *
 * @param {{ minDistance: number, maxDistance: number, unit: 'yd'|'m' }} club
 * @param {'yd'|'m'} unit
 * @returns {{ min: number, max: number }}
 */
export function clubRangeInUnit(club, unit) {
  return {
    min: displayValue(club.minDistance, club.unit, unit),
    max: displayValue(club.maxDistance, club.unit, unit),
  }
}

/**
 * Starting values of the pre-shot card, in this order:
 *   1. the last completed session (its club must still exist) – club, mode and
 *      tolerance, the card names that origin ("Wie letzte Session"),
 *   2. otherwise the club of the most recent session (ended or not),
 *   3. otherwise the first configured club,
 * each with the club's current stored range and mode Carry.
 *
 * `lastSession` is the newest session with `endedAt`; `lastClubId` is the club
 * of the newest session of any state (used for "zuletzt benutzter Schläger").
 * A session or club whose club no longer exists never wins.
 *
 * @param {{ clubs?: object[], settings?: object|null, lastSession?: object|null, lastClubId?: string|null }} [options]
 * @returns {object} The card's setup model.
 */
export function resolveSetupDefaults({ clubs = [], settings = null, lastSession = null, lastClubId = null } = {}) {
  const unit = settings?.unit ?? 'yd'
  const toleranceBase = settingsToleranceBase(settings)
  const clubById = (id) => clubs.find((club) => club.id === id) ?? null

  if (clubs.length === 0) return setupWithoutClubs(toleranceBase)

  const sessionClub = lastSession ? clubById(lastSession.clubId) : null
  if (lastSession && sessionClub) {
    return setupFromLastSession(lastSession, sessionClub, unit, toleranceBase)
  }

  const club = (lastClubId && clubById(lastClubId)) || clubs[0]
  return setupFromClub(club, unit, toleranceBase)
}

/**
 * Which values deviate from the card's baseline. The marker ("angepasst ·
 * zurücksetzen") is derived from the model, not from the DOM, so a re-render
 * keeps it.
 *
 * @param {object} setup
 * @returns {{ range: boolean, tolerance: boolean }}
 */
export function setupDiffersFromDefaults(setup) {
  const rangeBase = setup?.rangeBase
  const range =
    Boolean(rangeBase) &&
    (Number(setup?.rangeMin) !== Number(rangeBase.min) ||
      Number(setup?.rangeMax) !== Number(rangeBase.max))
  const toleranceBase = setup?.toleranceBase
  const tolerance =
    Boolean(toleranceBase) &&
    (setup?.toleranceMode !== toleranceBase.mode ||
      Number(setup?.tolerance) !== Number(toleranceBase.value))
  return { range, tolerance }
}

/**
 * Validation of the card's editable values before a start. The returned
 * message is the localized inline text for the first invalid value; `field`
 * names the input that must receive the focus.
 *
 * `toleranceEdited: false` means the tolerance still is the untouched settings
 * default: it is exact (e.g. 5.468 yd) and its display is rounded for the
 * input, so its raw text must not be re-validated as the session value.
 *
 * @param {object} [values]
 * @returns {{ valid: boolean, field: string|null, message: string }}
 */
export function validateSetupValues({
  rangeMinRaw,
  rangeMaxRaw,
  toleranceMode = 'absolute',
  toleranceRaw,
  toleranceEdited = true,
  maxRange = MANUAL_RANGE_MAX,
  unit = 'yd',
  voiceEnabled = false,
} = {}) {
  const min = parseRangeBound(rangeMinRaw, 'Min')
  if (min.error) return min.error
  const max = parseRangeBound(rangeMaxRaw, 'Max')
  if (max.error) return max.error

  if (min.value >= max.value) {
    return { valid: false, field: 'range-max', message: t('errors.form.minBelowMax') }
  }
  if (max.value > maxRange) {
    return {
      valid: false,
      field: 'range-max',
      message: voiceEnabled
        ? t('errors.form.maxAboveRangeVoice', { max: maxRange, unit })
        : t('errors.form.maxAboveRange', { max: maxRange, unit }),
    }
  }

  if (!toleranceEdited) return VALID_SETUP
  return validateTolerance({ toleranceMode, toleranceRaw })
}
