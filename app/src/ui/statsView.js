/**
 * The session summary: identity line, tolerance in the session's own threshold,
 * KPI cards, per-club table, shot table with verdicts and the footer actions.
 *
 * The session carries its own immutable failure threshold; the settings are
 * only the default for new sessions and must not be used for scoring here.
 * `renderStatsView` is the screen's entry point in `app.js`.
 */

import { computeStats, shotVerdict } from '../logic/stats.js'
import { displayValue, formatDistance } from '../logic/units.js'
import { renderViewHeader } from './viewHeader.js'
import { escapeHtml } from './escapeHtml.js'
import { wireShotEditors } from './shotEditor.js'
import {
  rememberHitrateExplanation,
  wasHitrateExplanationShown,
} from './firstRunHints.js'

/** The one sentence that explains the hit rate to a beginner. */
export const HITRATE_EXPLANATION =
  'Sie zählt die Schläge, die innerhalb der Schwelle am Ziel liegen.'

const IDENTITY_DATE = new Intl.DateTimeFormat('de-DE', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
})
const IDENTITY_DATE_LABEL = new Intl.DateTimeFormat('de-DE', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
})

// The separator is decorative; the non-breaking space keeps the dot on the
// previous line when the identity line wraps.
const IDENTITY_SEPARATOR =
  '<span class="summary-identity-sep" aria-hidden="true">\u00A0·</span> '

/**
 * Local, compact date for the summary's identity line: "Sa, 28. Nov".
 *
 * `formatToParts` strips the trailing periods de-DE puts on abbreviated
 * weekdays and months. The full-word form is the accessible label of the same
 * date, so screenreaders never hear the abbreviations twice.
 */
function identityDate(isoString) {
  if (!isoString) return null
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return null

  const parts = IDENTITY_DATE.formatToParts(date)
  const value = (type) => parts.find((part) => part.type === type)?.value ?? ''
  const weekday = value('weekday').replace(/\.$/, '')
  const day = value('day')
  const month = value('month').replace(/\.$/, '')
  if (!weekday || !day || !month) return null

  return {
    visible: `${weekday}, ${day}. ${month}`,
    label: IDENTITY_DATE_LABEL.format(date),
  }
}

/**
 * Duration in whole minutes, or `null` when the stored timestamps cannot
 * honestly provide one. A session without an end is not a zero-minute session.
 */
function identityDuration(session) {
  const startedAt = session?.startedAt
  const endedAt = session?.endedAt
  if (!startedAt || !endedAt) return null

  const started = new Date(startedAt).getTime()
  const ended = new Date(endedAt).getTime()
  if (!Number.isFinite(started) || !Number.isFinite(ended) || ended < started) return null

  const elapsed = ended - started
  if (elapsed < 60000) return { visible: 'unter 1 min', label: 'unter 1 Minute' }
  const minutes = Math.round(elapsed / 60000)
  return { visible: `${minutes} min`, label: `${minutes} Minuten` }
}

/**
 * The line that names the session: club · date · duration.
 *
 * `html` is the visible line; `label` is its full-word version for the group's
 * `aria-label`. Every part is derived from the stored session – nothing is
 * estimated, and missing data simply removes its segment.
 *
 * @param {object} session
 * @returns {{ html: string, label: string }}
 */
export function sessionIdentity(session) {
  const clubName = String(session?.clubName ?? '').trim() || 'Unbekannter Schläger'
  const date = identityDate(session?.startedAt)
  const duration = identityDuration(session)

  const segments = [`<span class="summary-identity-club">${escapeHtml(clubName)}</span>`]
  const labelParts = [clubName]

  if (date) {
    segments.push(
      `<time class="summary-identity-date" datetime="${escapeHtml(session.startedAt)}">${escapeHtml(date.visible)}</time>`
    )
    labelParts.push(date.label)
  }

  if (duration) {
    segments.push(
      `<span class="summary-identity-duration">${escapeHtml(duration.visible)}</span>`
    )
    labelParts.push(duration.label)
  }

  return {
    html: `<span aria-hidden="true">${segments.join(IDENTITY_SEPARATOR)}</span>`,
    label: labelParts.join(', '),
  }
}

/**
 * A distance in the display unit, or "–" for a stored value that is not a
 * finite number (a manipulated record must never print "NaN").
 */
function distanceText(value, fromUnit, unit) {
  const number = Number(value)
  return Number.isFinite(number) ? String(displayValue(number, fromUnit, unit)) : '–'
}

/** Number + unit in one non-breaking span, so "112 yd" never splits. */
function distanceCell(value, fromUnit, unit) {
  return `<span class="distance"><span class="value">${distanceText(value, fromUnit, unit)}</span> <span class="unit">${unit}</span></span>`
}

/** Threshold of the session as the summary names it. */
function toleranceLabelFor({ hasTolerance, toleranceMode, tolerance, toleranceUnit, unit }) {
  if (!hasTolerance) return 'nicht gespeichert'
  if (toleranceMode === 'percent') {
    // Same-unit formatting: the percent value never converts.
    return `${formatDistance(tolerance, toleranceUnit, toleranceUnit)} % der Ziel-Distanz`
  }
  const stored = `${formatDistance(tolerance, toleranceUnit, toleranceUnit)} ${toleranceUnit}`
  return toleranceUnit === unit
    ? `±${stored}`
    : `±${stored} · ${formatDistance(tolerance, toleranceUnit, unit)} ${unit}`
}

/** The same threshold, worded for the hit-rate card. */
function hitrateThresholdFor({ hasTolerance, toleranceMode, tolerance, toleranceUnit, unit }) {
  if (!hasTolerance) return 'ohne Schwelle'
  if (toleranceMode === 'percent') {
    return `innerhalb ${formatDistance(tolerance, toleranceUnit, toleranceUnit)} % der Ziel-Distanz`
  }
  return `innerhalb ${formatDistance(tolerance, toleranceUnit, unit)} ${unit}`
}

/**
 * Ergebnis cell: mark + amount + direction, the judgement also as text.
 * `hasTolerance` gates the verdict so legacy sessions show "–" instead of a
 * made-up result.
 */
function renderVerdictCell(shot, view) {
  const verdict = view.hasTolerance
    ? shotVerdict(shot, {
        toleranceMode: view.toleranceMode,
        tolerance: view.tolerance,
        toleranceUnit: view.toleranceUnit,
        displayUnit: view.unit,
      })
    : null
  if (!verdict) {
    return `
      <span class="verdict-mark is-unknown" aria-hidden="true">–</span>
      <span class="sr-only">Keine Schwelle gespeichert</span>
    `
  }

  const mark = verdict.within ? '✓' : '×'
  const judgement = verdict.within ? 'Innerhalb der Schwelle' : 'Außerhalb der Schwelle'
  const amount = `${verdict.amount} ${view.unit}`
  const text = verdict.direction ? `${amount} ${verdict.direction}` : amount

  return `
    <span class="verdict-mark ${verdict.within ? 'is-within' : 'is-outside'}" aria-hidden="true">${mark}</span>
    <span class="verdict-text">${escapeHtml(text)}</span>
    <span class="sr-only">${judgement}</span>
  `
}

function renderByClubRows(byClub, unit) {
  return byClub
    .map(
      (club) => `
        <tr>
          <td>${escapeHtml(club.clubName ?? 'Unbekannter Schläger')}</td>
          <td>${club.count}</td>
          <td>${club.withinThresholdPercent} %</td>
          <td>${club.averageDeviation} ${unit}</td>
        </tr>
      `
    )
    .join('')
}

function renderShotRows(view) {
  return view.shots
    .map(
      (shot, index) => `
        <tr class="shot-row" data-shot-id="${escapeHtml(shot.id)}" data-shot-index="${index + 1}">
          <td class="shot-target">${distanceCell(shot.targetDistance, shot.unit, view.unit)}</td>
          <td class="shot-actual"><span class="shot-arrow" aria-hidden="true">→ </span>${distanceCell(shot.actualDistance, shot.unit, view.unit)}</td>
          <td class="shot-verdict">${renderVerdictCell(shot, view)}</td>
          <td class="shot-actions">
            <button type="button" class="btn btn-secondary btn-small" data-action="edit" aria-label="Schlag ${index + 1} bearbeiten">Bearbeiten</button>
          </td>
        </tr>
      `
    )
    .join('')
}

function renderSummaryHeader(view) {
  const unitName = view.unit === 'm' ? 'Metern' : 'Yards'
  return `
    <p class="summary-identity" id="summary-identity" role="group" aria-label="${escapeHtml(view.identity.label)}">${view.identity.html}</p>
    <p class="stats-unit">Entfernungen in ${unitName}</p>
    <p class="session-tolerance">Toleranz: ${view.toleranceLabel}</p>
  `
}

function renderUndoSnackbar(undoShot) {
  if (!undoShot) return ''
  return `
    <div class="undo-snackbar" role="status" aria-live="polite">
      <span>„Schlag ${escapeHtml(undoShot.position)}“ gelöscht.</span>
      <button type="button" class="btn btn-secondary" id="undo-delete-shot">Rückgängig</button>
    </div>
  `
}

function renderStatCards(view) {
  const { stats, hasTolerance, hitrateThreshold, showExplanation } = view
  return `
    <div class="stats-cards-wrap">
      <div class="stats-cards">
        <div class="stat-card">
          <div class="stat-label">Schläge gesamt</div>
          <div class="stat-value">${stats.total.count}</div>
        </div>
        <div class="stat-card stat-card-hitrate" role="group" aria-labelledby="hitrate-label"${hasTolerance ? ' aria-describedby="hitrate-explanation"' : ''}>
          <div class="stat-label" id="hitrate-label">Trefferquote</div>
          <div class="stat-value">${hasTolerance ? `${stats.total.withinThresholdPercent} %` : '–'}</div>
          <div class="stat-threshold">${escapeHtml(hitrateThreshold)}</div>
          ${hasTolerance
            ? `<p class="stat-explanation${showExplanation ? '' : ' sr-only'}" id="hitrate-explanation">${HITRATE_EXPLANATION}</p>`
            : ''}
        </div>
        <div class="stat-card">
          <div class="stat-label">Ø Abweichung</div>
          <div class="stat-value">${stats.total.averageDeviation} ${view.unit}</div>
        </div>
      </div>
    </div>
  `
}

function renderClubTable(view) {
  return `
    <div class="stats-table-wrap">
      <table class="stats-table">
        <thead>
          <tr>
            <th>Schläger</th>
            <th>Schläge</th>
            <th>Innerhalb</th>
            <th>Ø Abweichung</th>
          </tr>
        </thead>
        <tbody>
          ${renderByClubRows(view.stats.byClub, view.unit)}
        </tbody>
      </table>
    </div>
  `
}

function renderShotsTable(view) {
  return `
    <div class="shots-table-wrap">
      <table class="shots-table">
        <thead>
          <tr>
            <th>Ziel</th>
            <th>Ist</th>
            <th>Ergebnis</th>
            <th>Aktion</th>
          </tr>
        </thead>
        <tbody>
          ${renderShotRows(view)}
        </tbody>
      </table>
    </div>
  `
}

function renderResultsSection(view) {
  if (view.shots.length === 0) {
    return '<p class="empty-session">Keine Schläge aufgezeichnet.</p>'
  }
  return `
    ${renderStatCards(view)}
    ${renderClubTable(view)}
    <h2 class="shots-heading">Schläge</h2>
    ${renderShotsTable(view)}
  `
}

function renderFooterActions() {
  return `
    <div class="stats-actions">
      <button type="button" class="btn btn-primary btn-large" id="new-session">Neue Session</button>
      <button type="button" class="btn btn-secondary" id="export-session-csv">CSV exportieren</button>
      <button type="button" class="btn btn-secondary" id="open-config">Einstellungen</button>
    </div>
  `
}

function renderStatsMarkup(view) {
  return `
    ${renderViewHeader({ title: 'Session-Zusammenfassung', backId: 'stats-back' })}
    ${renderSummaryHeader(view)}
    ${renderUndoSnackbar(view.undoShot)}
    ${renderResultsSection(view)}
    ${renderFooterActions()}
  `
}

/**
 * The session's threshold in the display unit. Percent values never convert;
 * absolute values are read in the unit they were stored with.
 */
function resolveTolerance(session, settings) {
  const unit = settings?.unit ?? 'yd'
  const toleranceMode = session?.toleranceMode ?? 'absolute'
  const tolerance = Number(session?.tolerance)
  const hasTolerance = Number.isFinite(tolerance) && tolerance > 0
  const toleranceUnit = session?.toleranceUnit ?? session?.unit ?? unit
  return { unit, toleranceMode, tolerance, hasTolerance, toleranceUnit }
}

/** Derives every value the summary shows from the session, shots and settings. */
function createStatsView(options) {
  const { session, shots, settings, hintStorage } = options
  const tolerance = resolveTolerance(session, settings)
  const stats = computeStats(shots, {
    toleranceMode: tolerance.toleranceMode,
    tolerance: tolerance.tolerance,
    toleranceUnit: tolerance.toleranceUnit,
    displayUnit: tolerance.unit,
  })

  // Explain the number once per device. The marker is local-only; without a
  // threshold there is no number to explain and no marker is written.
  const showExplanation =
    tolerance.hasTolerance && !wasHitrateExplanationShown(hintStorage)
  if (showExplanation) rememberHitrateExplanation(hintStorage)

  return {
    ...options,
    ...tolerance,
    stats,
    showExplanation,
    identity: sessionIdentity(session),
    toleranceLabel: toleranceLabelFor(tolerance),
    hitrateThreshold: hitrateThresholdFor(tolerance),
  }
}

function wireStatsActions(el, view) {
  el.querySelector('#stats-back')?.addEventListener('click', view.onBack)
  // The shared header stays untouched; the summary only adds its own
  // description, so the focused heading names the session it belongs to.
  el.querySelector('.view-header h1')?.setAttribute('aria-describedby', 'summary-identity')
  el.querySelector('#new-session')?.addEventListener('click', view.onNewSession)
  el.querySelector('#export-session-csv')?.addEventListener('click', () => {
    if (view.session?.id) view.onExportCsv?.(view.session.id)
  })
  el.querySelector('#open-config')?.addEventListener('click', view.onConfig)
  el.querySelector('#undo-delete-shot')?.addEventListener('click', () => {
    view.onUndoDelete?.()
  })
}

/**
 * @param {Object} options
 * @param {object} options.session
 * @param {object[]} options.shots
 * @param {object|null} options.settings
 * @param {{ position: number }|null} [options.undoShot] - Deleted shot for the snackbar.
 * @param {() => void} options.onNewSession
 * @param {() => void} options.onConfig
 * @param {() => void} options.onBack
 * @param {(shotId: string, patch: object) => void} [options.onUpdateShot]
 * @param {(shotId: string) => void} [options.onDeleteShot]
 * @param {() => void} [options.onUndoDelete]
 * @param {(sessionId: string) => void} [options.onExportCsv]
 * @param {Storage|null} [options.hintStorage]
 * @returns {HTMLElement}
 */
export function renderStatsView({
  session,
  shots,
  settings,
  undoShot,
  onNewSession,
  onConfig,
  onBack,
  onUpdateShot,
  onDeleteShot,
  onUndoDelete,
  onExportCsv,
  hintStorage,
}) {
  const el = document.createElement('section')
  el.className = 'view stats-view'

  const view = createStatsView({
    session,
    shots,
    settings,
    undoShot,
    onNewSession,
    onConfig,
    onBack,
    onUpdateShot,
    onDeleteShot,
    onUndoDelete,
    onExportCsv,
    hintStorage,
  })

  el.innerHTML = renderStatsMarkup(view)
  wireStatsActions(el, view)
  wireShotEditors(el, {
    shots: view.shots,
    unit: view.unit,
    onUpdateShot,
    onDeleteShot,
  })
  return el
}
