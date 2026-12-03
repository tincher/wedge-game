/**
 * The setup screen as a pre-shot card: it confirms the session about to start
 * (club, range as display number, mode, tolerance) instead of configuring it.
 * Exactly one primary action starts it; "Sessions" and "Einstellungen" are
 * secondary footer actions.
 *
 * `setup` is the model owned by `app.js` (so a re-render keeps the selection);
 * every edit calls `onSetupChange(nextSetup)`. Club names come from IndexedDB
 * (and via sync from a server): they are built per DOM and never interpolated
 * into markup (see `openspec/specs/untrusted-content-rendering`).
 *
 * The card's model and validation rules live in `setupModel.js`, its markup in
 * `setupCardMarkup.js`; both are re-exported here for existing callers.
 */

import { t } from '../i18n/index.js'
import { formatDate } from '../i18n/format.js'
import { displayValue } from '../logic/units.js'
import { modelRange } from '../logic/weightedSampler.js'
import {
  MANUAL_RANGE_MAX,
  VOICE_RANGE_MAX,
  clubRangeInUnit,
  formatToleranceNumber,
  parseNumberInput,
  resolveSetupDefaults,
  settingsToleranceBase,
  setupDiffersFromDefaults,
  toleranceDisplayText,
  validateSetupValues,
} from './setupModel.js'
import { renderSetupCardMarkup, renderSetupEmptyMarkup } from './setupCardMarkup.js'

export {
  clubRangeInUnit,
  formatToleranceNumber,
  formatToleranceValue,
  parseNumberInput,
  resolveSetupDefaults,
  settingsToleranceBase,
  setupDiffersFromDefaults,
  toleranceDisplayText,
  validateSetupValues,
} from './setupModel.js'

/** Queries every node the card wires, once after its markup is in the DOM. */
function queryCardNodes(el) {
  const byId = (id) => el.querySelector(`#${id}`)
  return {
    origin: byId('setup-origin'),
    clubName: byId('setup-club-name'),
    clubDisclosure: byId('club-disclosure'),
    clubRow: byId('club-select-row'),
    clubSelect: byId('club-select'),
    rangeValue: byId('setup-range-value'),
    rangeUnit: byId('setup-range-unit'),
    facts: byId('setup-facts'),
    rangeAdjust: byId('range-adjust'),
    toleranceAdjust: byId('tolerance-adjust'),
    rangeDisclosure: byId('range-disclosure'),
    rangeFields: byId('range-fields'),
    rangeMin: byId('range-min'),
    rangeMax: byId('range-max'),
    rangeError: byId('range-error'),
    toleranceDisclosure: byId('tolerance-disclosure'),
    toleranceFields: byId('tolerance-fields'),
    toleranceMode: byId('tolerance-mode'),
    toleranceValue: byId('tolerance-value'),
    toleranceUnit: byId('tolerance-unit'),
    toleranceUnitHint: byId('tolerance-unit-hint'),
    toleranceError: byId('tolerance-error'),
    toleranceDisplay: byId('tolerance-display'),
    startButton: byId('start-session'),
    startReason: byId('start-reason'),
    rangeReset: byId('range-reset'),
    toleranceReset: byId('tolerance-reset'),
    modelStatus: byId('model-status'),
    modelNotice: byId('model-notice'),
    modelRangeNotice: byId('model-range-notice'),
    loadModel: byId('load-model'),
    modeInputs: Array.from(el.querySelectorAll('input[name="mode"]')),
  }
}

/** Club names are untrusted (IndexedDB/sync): per DOM, never as markup. */
function appendClubOptions(clubSelect, clubs, unit) {
  for (const club of clubs) {
    const range = clubRangeInUnit(club, unit)
    const option = document.createElement('option')
    option.value = club.id
    option.dataset.min = range.min
    option.dataset.max = range.max
    option.textContent = `${club.name} (${range.min}–${range.max} ${unit})`
    clubSelect.appendChild(option)
  }
}

function clubNameOf(clubs, clubId) {
  return clubs.find((club) => club.id === clubId)?.name ?? ''
}

/** Display range of the selected club, falling back to the model's range. */
function clubRangeOf(clubs, state, unit) {
  const club = clubs.find((entry) => entry.id === state.model.clubId)
  return club ? clubRangeInUnit(club, unit) : { min: state.model.rangeMin, max: state.model.rangeMax }
}

function isPercentMode(state) {
  return state.model.toleranceMode === 'percent'
}

function setError(errorEl, message) {
  if (message) {
    errorEl.textContent = message
    errorEl.hidden = false
  } else {
    errorEl.textContent = ''
    errorEl.hidden = true
  }
}

/** Shows the first invalid field's message once a start was attempted. */
function syncErrors({ nodes, state }, validity) {
  const show = state.attempted && !validity.valid
  setError(nodes.rangeError, show && String(validity.field).startsWith('range') ? validity.message : '')
  setError(nodes.toleranceError, show && validity.field === 'tolerance' ? validity.message : '')
  for (const [input, field] of [
    [nodes.rangeMin, 'range-min'],
    [nodes.rangeMax, 'range-max'],
    [nodes.toleranceValue, 'tolerance'],
  ]) {
    if (show && validity.field === field) input.setAttribute('aria-invalid', 'true')
    else input.removeAttribute('aria-invalid')
  }
}

function cardValidity({ nodes, state, maxRange, unit, voiceEnabled }) {
  return validateSetupValues({
    rangeMinRaw: nodes.rangeMin.value,
    rangeMaxRaw: nodes.rangeMax.value,
    toleranceMode: state.model.toleranceMode,
    toleranceRaw: nodes.toleranceValue.value,
    toleranceEdited: state.toleranceEdited,
    maxRange,
    unit,
    voiceEnabled,
  })
}

function syncIdentity({ nodes, state, clubs, unit }) {
  const { model } = state
  nodes.origin.hidden = model.origin !== 'last-session'
  nodes.clubName.textContent = clubNameOf(clubs, model.clubId)
  if (nodes.clubSelect.value !== model.clubId) nodes.clubSelect.value = model.clubId
  nodes.rangeValue.textContent =
    model.rangeMin == null || model.rangeMax == null ? '–' : `${model.rangeMin}–${model.rangeMax}`
  nodes.rangeUnit.textContent = unit
}

function syncToleranceText({ nodes, state, unit }) {
  const toleranceText = toleranceDisplayText({
    mode: state.model.toleranceMode,
    value: state.model.tolerance,
    unit,
  })
  const mode = state.model.mode === 'total' ? t('common.mode.total') : t('common.mode.carry')
  nodes.facts.textContent = toleranceText
    ? t('setup.facts', { mode, tolerance: `±${toleranceText}` })
    : t('setup.factsNoTolerance', { mode })
  nodes.toleranceDisplay.textContent = toleranceText || t('setup.toleranceUnset')
}

function syncAdjustMarkers({ nodes, state }) {
  const diffs = setupDiffersFromDefaults(state.model)
  nodes.rangeAdjust.hidden = !diffs.range
  nodes.toleranceAdjust.hidden = !diffs.tolerance
}

/** The cached model payload of the card's club, or `null` (in-memory read). */
function modelOf(ctx) {
  return ctx.modelFor?.(ctx.state.model.clubId) ?? null
}

/**
 * Status block of the selected club's model: date and sample size when one is
 * active, otherwise the plain "random targets" state. The server payload is
 * untrusted like every stored record, so it is rendered per DOM, never as
 * markup.
 */
function syncModelStatus(ctx) {
  const { nodes, state, modelLoading } = ctx
  const payload = modelOf(ctx)
  nodes.modelStatus.replaceChildren()

  if (payload) {
    const badge = document.createElement('span')
    badge.className = 'setup-model-badge'
    badge.textContent = t('setup.modelActive')
    nodes.modelStatus.appendChild(badge)

    const date = formatDate(payload.generated_at)
    const samples = Number(payload.sample_count)
    const meta = [
      date ? t('setup.modelGenerated', { date }) : '',
      Number.isFinite(samples) ? t('setup.modelSamples', { count: samples }) : '',
    ]
      .filter(Boolean)
      .join(' · ')
    if (meta) {
      const metaEl = document.createElement('span')
      metaEl.className = 'setup-model-meta'
      metaEl.textContent = meta
      nodes.modelStatus.appendChild(metaEl)
    }
  } else {
    nodes.modelStatus.textContent = t('setup.modelNone')
  }

  const loading = modelLoading === state.model.clubId
  nodes.loadModel.textContent = loading ? t('setup.modelLoading') : t('setup.modelLoad')
  nodes.loadModel.disabled = loading
  if (loading) nodes.loadModel.setAttribute('aria-busy', 'true')
  else nodes.loadModel.removeAttribute('aria-busy')
}

/** Download notice for the selected club: 404 (localized) or technical error. */
function syncModelNotice(ctx) {
  const { nodes, state, modelNotice } = ctx
  const notice = modelNotice && modelNotice.clubId === state.model.clubId ? modelNotice : null
  const text = !notice
    ? ''
    : notice.kind === 'notFound'
      ? t('setup.modelNotAvailable')
      : (notice.message ?? '')
  nodes.modelNotice.textContent = text
  nodes.modelNotice.hidden = !text
  nodes.modelNotice.classList.toggle('error', Boolean(notice) && notice.kind !== 'notFound')
}

/**
 * The model range may deviate from the configured range (e.g. it was retrained
 * for another range). It is only announced, never blocked: the model range is
 * the more consistent data basis (design decision 5).
 */
function syncModelRangeNotice(ctx) {
  const { nodes, state, unit } = ctx
  const payload = modelOf(ctx)
  const range = payload ? modelRange(payload.weights) : null
  const configured = { min: Number(state.model.rangeMin), max: Number(state.model.rangeMax) }
  if (!range) {
    nodes.modelRangeNotice.hidden = true
    nodes.modelRangeNotice.textContent = ''
    return
  }
  const modelMin = displayValue(range.min, 'm', unit)
  const modelMax = displayValue(range.max, 'm', unit)
  const deviates = modelMin !== configured.min || modelMax !== configured.max
  nodes.modelRangeNotice.textContent = deviates
    ? t('setup.modelRangeMismatch', { modelMin, modelMax, unit })
    : ''
  nodes.modelRangeNotice.hidden = !deviates
}

function syncToleranceControls({ nodes, state, unit }) {
  const percent = isPercentMode(state)
  nodes.toleranceMode.value = state.model.toleranceMode
  nodes.toleranceUnit.textContent = percent ? '%' : unit
  nodes.toleranceUnitHint.textContent = percent
    ? t('setup.toleranceHintPercent')
    : t('setup.toleranceHintUnit', { unit })
  nodes.toleranceValue.inputMode = percent ? 'decimal' : 'numeric'
}

function syncModeSelection({ nodes, state }) {
  for (const input of nodes.modeInputs) input.checked = input.value === state.model.mode
}

function syncStartButton({ nodes, state, starting }, validity) {
  nodes.startButton.textContent = starting ? t('setup.starting') : t('setup.start')
  nodes.startButton.disabled = starting
  if (starting) nodes.startButton.setAttribute('aria-busy', 'true')
  else nodes.startButton.removeAttribute('aria-busy')
  if (!starting && !validity.valid) nodes.startButton.setAttribute('aria-disabled', 'true')
  else nodes.startButton.removeAttribute('aria-disabled')
  nodes.startReason.textContent = validity.valid ? '' : validity.message
  syncErrors({ nodes, state }, validity)
}

/**
 * Applies the model to every derived node. The card never re-renders as a
 * whole on an edit: the fields keep their values, the selection and the focus,
 * and a later full render (e.g. an online-status change) rebuilds the same
 * state from `app.js`.
 *
 * @returns {{ valid: boolean, field: string|null, message: string }}
 */
function syncCard(ctx) {
  syncIdentity(ctx)
  syncModelStatus(ctx)
  syncModelNotice(ctx)
  syncModelRangeNotice(ctx)
  syncToleranceText(ctx)
  syncAdjustMarkers(ctx)
  syncToleranceControls(ctx)
  syncModeSelection(ctx)

  const validity = cardValidity(ctx)
  syncStartButton(ctx, validity)
  return validity
}

function applyCardPatch(ctx, patch) {
  ctx.state.model = { ...ctx.state.model, ...patch }
  ctx.onSetupChange?.(ctx.state.model)
}

function updateCard(ctx, patch) {
  applyCardPatch(ctx, patch)
  return syncCard(ctx)
}

/**
 * Toggles a disclosure panel and stores its open state in the model so a later
 * full render restores it.
 */
function toggleDisclosure(ctx, key, button, panel, open, focusTarget) {
  const nextOpen = open ?? button.getAttribute('aria-expanded') !== 'true'
  button.setAttribute('aria-expanded', String(nextOpen))
  panel.hidden = !nextOpen
  // The open state is part of the model: a re-render must not close a panel
  // the user just opened (the values are seeded from `app.js` state).
  if (ctx.state.model[key] !== nextOpen) updateCard(ctx, { [key]: nextOpen })
  else syncCard(ctx)
  if (nextOpen && focusTarget) focusTarget.focus()
}

function fillRangeInputs(nodes, range) {
  nodes.rangeMin.value = range.min == null ? '' : String(range.min)
  nodes.rangeMax.value = range.max == null ? '' : String(range.max)
}

function fillToleranceInput(nodes, state) {
  nodes.toleranceValue.value = formatToleranceNumber(state.model.tolerance)
}

function wireClubDisclosure(ctx) {
  const { nodes } = ctx
  nodes.clubDisclosure.addEventListener('click', () => {
    toggleDisclosure(ctx, 'clubOpened', nodes.clubDisclosure, nodes.clubRow, undefined, nodes.clubSelect)
  })
}

function wireClubSelect(ctx) {
  const { nodes, state, clubs, unit, toleranceDefaults } = ctx
  nodes.clubSelect.addEventListener('change', () => {
    const club = clubs.find((entry) => entry.id === nodes.clubSelect.value)
    if (!club) return
    const range = clubRangeInUnit(club, unit)
    fillRangeInputs(nodes, range)
    // A different club resets range, mode and tolerance to that club's
    // defaults and drops the "Wie letzte Session" origin.
    state.toleranceEdited = false
    state.attempted = false
    updateCard(ctx, {
      clubId: club.id,
      rangeMin: range.min,
      rangeMax: range.max,
      rangeBase: range,
      mode: 'carry',
      toleranceMode: toleranceDefaults.mode,
      tolerance: toleranceDefaults.value,
      toleranceBase: toleranceDefaults,
      origin: 'club',
    })
    fillToleranceInput(nodes, state)
    toggleDisclosure(ctx, 'clubOpened', nodes.clubDisclosure, nodes.clubRow, false)
    nodes.clubDisclosure.focus()
  })
}

function wireModelSection(ctx) {
  const { nodes, state, onLoadModel } = ctx
  nodes.loadModel.addEventListener('click', () => {
    if (nodes.loadModel.disabled) return
    onLoadModel?.(state.model.clubId)
  })
}

function wireModeInputs(ctx) {
  for (const input of ctx.nodes.modeInputs) {
    input.addEventListener('change', () => {
      if (input.checked) updateCard(ctx, { mode: input.value })
    })
  }
}

function wireDisclosures(ctx) {
  const { nodes } = ctx
  nodes.rangeDisclosure.addEventListener('click', () => {
    toggleDisclosure(ctx, 'rangeOpened', nodes.rangeDisclosure, nodes.rangeFields, undefined, nodes.rangeMin)
  })
  nodes.toleranceDisclosure.addEventListener('click', () => {
    toggleDisclosure(
      ctx,
      'toleranceOpened',
      nodes.toleranceDisclosure,
      nodes.toleranceFields,
      undefined,
      nodes.toleranceValue
    )
  })
}

function wireRangeInputs(ctx) {
  const { nodes } = ctx
  const onRangeInput = () => {
    const min = parseNumberInput(nodes.rangeMin.value)
    const max = parseNumberInput(nodes.rangeMax.value)
    updateCard(ctx, {
      rangeMin: min.ok ? min.value : null,
      rangeMax: max.ok ? max.value : null,
    })
  }
  nodes.rangeMin.addEventListener('input', onRangeInput)
  nodes.rangeMax.addEventListener('input', onRangeInput)
}

function wireToleranceInputs(ctx) {
  const { nodes, state } = ctx
  nodes.toleranceValue.addEventListener('input', () => {
    state.toleranceEdited = true
    const parsed = parseNumberInput(nodes.toleranceValue.value)
    updateCard(ctx, { tolerance: parsed.ok ? parsed.value : null })
  })

  nodes.toleranceMode.addEventListener('change', () => {
    // A mode switch never reinterprets the digit: the field is emptied and the
    // user enters the value in the new unit (spec: "ausdrücklich umrechnen
    // oder leeren").
    nodes.toleranceValue.value = ''
    state.toleranceEdited = true
    updateCard(ctx, { toleranceMode: nodes.toleranceMode.value, tolerance: null })
  })
}

function wireResetButtons(ctx) {
  const { nodes, state, toleranceDefaults } = ctx
  nodes.rangeReset.addEventListener('click', () => {
    const range = clubRangeOf(ctx.clubs, state, ctx.unit)
    fillRangeInputs(nodes, range)
    updateCard(ctx, { rangeMin: range.min, rangeMax: range.max, rangeBase: range })
    nodes.rangeMin.focus()
  })

  nodes.toleranceReset.addEventListener('click', () => {
    state.toleranceEdited = false
    applyCardPatch(ctx, {
      toleranceMode: toleranceDefaults.mode,
      tolerance: toleranceDefaults.value,
      toleranceBase: toleranceDefaults,
    })
    fillToleranceInput(nodes, state)
    syncCard(ctx)
  })
}

/** Opens the field that blocks the start, shows its error and focuses it. */
function focusInvalidField(ctx, validity) {
  const { nodes } = ctx
  if (validity.field === 'tolerance') {
    toggleDisclosure(ctx, 'toleranceOpened', nodes.toleranceDisclosure, nodes.toleranceFields, true)
    nodes.toleranceValue.focus()
    return
  }
  toggleDisclosure(ctx, 'rangeOpened', nodes.rangeDisclosure, nodes.rangeFields, true)
  ;(validity.field === 'range-min' ? nodes.rangeMin : nodes.rangeMax).focus()
}

function wireStartButton(ctx) {
  const { nodes, state, starting, onStartSession } = ctx
  nodes.startButton.addEventListener('click', () => {
    if (starting) return
    state.attempted = true
    const validity = syncCard(ctx)
    if (!validity.valid) {
      focusInvalidField(ctx, validity)
      return
    }
    onStartSession?.({
      clubId: state.model.clubId,
      rangeMin: Number(nodes.rangeMin.value),
      rangeMax: Number(nodes.rangeMax.value),
      mode: state.model.mode,
      toleranceMode: state.model.toleranceMode,
      // Already in the session unit and exact: an untouched default keeps the
      // converted settings value instead of the rounded display.
      tolerance: state.model.tolerance,
    })
  })
}

/** Fills the card from the model and wires every control in one pass. */
function initCard(el, options) {
  const { model, clubs, unit, voiceEnabled, maxRange, starting, toleranceDefaults } = options
  const nodes = queryCardNodes(el)
  const ctx = {
    nodes,
    // Errors appear on the first start attempt and are kept up to date while
    // the user corrects the value (design: inline validation instead of
    // window.alert). An untouched tolerance is the exact settings value; its
    // input shows a rounded display, so only an edit replaces it.
    state: { model, attempted: false, toleranceEdited: false },
    clubs,
    unit,
    voiceEnabled,
    maxRange,
    starting,
    toleranceDefaults,
    modelFor: options.modelFor,
    modelNotice: options.modelNotice,
    modelLoading: options.modelLoading,
    onSetupChange: options.onSetupChange,
    onStartSession: options.onStartSession,
    onLoadModel: options.onLoadModel,
  }

  appendClubOptions(nodes.clubSelect, clubs, unit)
  fillRangeInputs(nodes, { min: model.rangeMin, max: model.rangeMax })
  fillToleranceInput(nodes, ctx.state)
  nodes.clubSelect.value = model.clubId
  syncCard(ctx)

  wireClubDisclosure(ctx)
  wireClubSelect(ctx)
  wireModelSection(ctx)
  wireModeInputs(ctx)
  wireDisclosures(ctx)
  wireRangeInputs(ctx)
  wireToleranceInputs(ctx)
  wireResetButtons(ctx)
  wireStartButton(ctx)
}

/**
 * @param {Object} options
 * @param {object|null} [options.setup] - Model from `app.js`; resolved from the
 *   last session or the clubs when absent.
 * @param {object[]} [options.clubs]
 * @param {object|null} [options.settings]
 * @param {boolean} [options.starting] - An in-flight start disables the action.
 * @param {(setup: object) => void} [options.onSetupChange]
 * @param {(shot: object) => void} [options.onStartSession]
 * @param {(clubId: string) => object|null} [options.modelFor] - Cached model
 *   payload of a club (in-memory; `null` without one).
 * @param {{ clubId: string, kind: 'notFound'|'error', message?: string }|null} [options.modelNotice]
 * @param {string|null} [options.modelLoading] - Club id whose download runs.
 * @param {(clubId: string) => void} [options.onLoadModel]
 * @param {() => void} [options.onCreateClub]
 * @param {() => void} [options.onOpenConfig]
 * @param {() => void} [options.onOpenSessions]
 * @returns {HTMLElement}
 */
export function renderSetupView({
  setup = null,
  clubs = [],
  settings = null,
  starting = false,
  onSetupChange,
  onStartSession,
  modelFor,
  modelNotice = null,
  modelLoading = null,
  onLoadModel,
  onCreateClub,
  onOpenConfig,
  onOpenSessions,
} = {}) {
  const el = document.createElement('section')
  el.className = 'view setup-view'

  const unit = settings?.unit ?? 'yd'
  const voiceEnabled = Boolean(settings?.voiceEnabled)
  const maxRange = voiceEnabled ? VOICE_RANGE_MAX : MANUAL_RANGE_MAX
  // Reset target for the tolerance: the settings default. A last-session card
  // may be seeded with a session override; "zurücksetzen" restores the
  // settings value (design decision 3).
  const toleranceDefaults = settingsToleranceBase(settings)
  const model = setup ? { ...setup } : resolveSetupDefaults({ clubs, settings })

  el.innerHTML = model.empty
    ? renderSetupEmptyMarkup()
    : renderSetupCardMarkup({ unit, maxRange, voiceEnabled, model })

  if (model.empty) {
    el.querySelector('#start-session')?.addEventListener('click', () => onCreateClub?.())
  }

  el.querySelector('#open-config')?.addEventListener('click', () => onOpenConfig?.())
  el.querySelector('#open-sessions')?.addEventListener('click', () => onOpenSessions?.())

  if (model.empty) return el

  initCard(el, {
    model,
    clubs,
    unit,
    voiceEnabled,
    maxRange,
    starting,
    toleranceDefaults,
    modelFor,
    modelNotice,
    modelLoading,
    onSetupChange,
    onStartSession,
    onLoadModel,
  })
  return el
}
