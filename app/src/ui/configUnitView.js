/**
 * "Einheit und Schwelle" screen: unit and threshold mode with autosave and a
 * validation gate for the threshold value.
 */
import { thresholdHintText, unitLabel } from './configLabels.js'
import { settingsHeader, wireBack } from './configDomHelpers.js'

const AUTOSAVE_DEBOUNCE_MS = 400

function unitThresholdFormHtml({ unit, thresholdMode, threshold, isPercent }) {
  return `
    ${settingsHeader('Einheit und Schwelle')}
    <form class="settings-form" id="unit-threshold-form" novalidate>
      <label for="settings-unit">Anzeige-Einheit</label>
      <select id="settings-unit">
        <option value="yd" ${unit === 'yd' ? 'selected' : ''}>Yards</option>
        <option value="m" ${unit === 'm' ? 'selected' : ''}>Meter</option>
      </select>

      <label for="settings-threshold-mode">Schwellen-Modus</label>
      <select id="settings-threshold-mode">
        <option value="absolute" ${thresholdMode === 'absolute' ? 'selected' : ''}>Absolut (Distanz)</option>
        <option value="percent" ${isPercent ? 'selected' : ''}>Prozentual vom Ziel</option>
      </select>

      <label for="settings-threshold" id="settings-threshold-label">Toleranz (${isPercent ? '%' : unitLabel(unit)})</label>
      <input id="settings-threshold" type="number" inputmode="${isPercent ? 'decimal' : 'numeric'}" min="${isPercent ? '0.1' : '1'}" step="${isPercent ? 'any' : '1'}" value="${threshold}" aria-describedby="settings-threshold-error settings-threshold-hint">
      <p class="error hidden" id="settings-threshold-error">Die absolute Toleranz muss eine ganze Zahl größer als 0 sein.</p>
      <p class="hint" id="settings-threshold-hint"></p>
      <p class="saved-feedback" id="unit-saved" role="status" aria-live="polite"></p>
    </form>
  `
}

function createThresholdContext({ el, unit, onAutosaveSettings }) {
  return {
    el,
    unit,
    onAutosaveSettings,
    thresholdTimer: null,
    unitTimer: null,
    refs: {
      unitSelect: el.querySelector('#settings-unit'),
      modeSelect: el.querySelector('#settings-threshold-mode'),
      thresholdInput: el.querySelector('#settings-threshold'),
      thresholdLabel: el.querySelector('#settings-threshold-label'),
      thresholdHint: el.querySelector('#settings-threshold-hint'),
      thresholdError: el.querySelector('#settings-threshold-error'),
      savedEl: el.querySelector('#unit-saved'),
    },
  }
}

function displayUnit(ctx) {
  return ctx.refs.unitSelect.value || ctx.unit
}

function setSaved(ctx, text) {
  ctx.refs.savedEl.textContent = text
}

function refreshThresholdCopy(ctx) {
  const { modeSelect, thresholdLabel, thresholdHint } = ctx.refs
  const percent = modeSelect.value === 'percent'
  thresholdLabel.textContent = `Toleranz (${percent ? '%' : unitLabel(displayUnit(ctx))})`
  thresholdHint.textContent = thresholdHintText({
    mode: modeSelect.value,
    unit: displayUnit(ctx),
  })
}

function applyThresholdModeInput(ctx) {
  const { modeSelect, thresholdInput } = ctx.refs
  const percent = modeSelect.value === 'percent'
  thresholdInput.inputMode = percent ? 'decimal' : 'numeric'
  thresholdInput.min = percent ? '0.1' : '1'
  thresholdInput.step = percent ? 'any' : '1'
}

function validateThreshold(ctx) {
  const mode = ctx.refs.modeSelect.value
  const raw = ctx.refs.thresholdInput.value.trim()
  const value = Number(raw)
  const percent = mode === 'percent'
  if (raw === '' || !Number.isFinite(value) || value <= 0) {
    return { ok: false, error: 'Die Toleranz muss größer als 0 sein.' }
  }
  if (!percent && !Number.isInteger(value)) {
    return { ok: false, error: 'Die absolute Toleranz muss eine ganze Zahl sein.' }
  }
  return { ok: true, mode, value }
}

function showThresholdError(ctx, message) {
  const { thresholdError, thresholdInput } = ctx.refs
  thresholdError.textContent = message
  thresholdError.classList.remove('hidden')
  thresholdInput.setAttribute('aria-invalid', 'true')
  // Keep the focus in the offending field (contract: invalid keeps focus).
  if (ctx.el.isConnected && document.activeElement !== thresholdInput) {
    thresholdInput.focus({ preventScroll: true })
  }
}

function clearThresholdError(ctx) {
  ctx.refs.thresholdError.classList.add('hidden')
  ctx.refs.thresholdInput.removeAttribute('aria-invalid')
}

/**
 * Validates and saves. The save is a state-level operation: it must fire even
 * if the user has navigated away (the detached field still holds the typed
 * value), so a quick "back" never drops a change. Only the DOM feedback needs
 * the view.
 */
function attemptThresholdSave(ctx) {
  const result = validateThreshold(ctx)
  if (!result.ok) {
    showThresholdError(ctx, result.error)
    return
  }
  clearThresholdError(ctx)
  // The absolute threshold is stored in the active display unit; keep the
  // stored unit in sync even when the mode/value save is the only event.
  Promise.resolve(
    ctx.onAutosaveSettings?.({
      thresholdMode: result.mode,
      threshold: result.value,
      thresholdUnit: displayUnit(ctx),
    })
  )
    .then(() => {
      if (ctx.el.isConnected) setSaved(ctx, 'Gespeichert')
    })
    .catch(() => {})
}

function scheduleThresholdSave(ctx) {
  setSaved(ctx, '')
  clearTimeout(ctx.thresholdTimer)
  ctx.thresholdTimer = setTimeout(() => attemptThresholdSave(ctx), AUTOSAVE_DEBOUNCE_MS)
}

function saveUnitChange(ctx) {
  const nextUnit = ctx.refs.unitSelect.value
  Promise.resolve(ctx.onAutosaveSettings?.({ unit: nextUnit, thresholdUnit: nextUnit }))
    .then(() => {
      if (ctx.el.isConnected) setSaved(ctx, 'Gespeichert')
    })
    .catch(() => {})
}

function revalidateThreshold(ctx) {
  const result = validateThreshold(ctx)
  if (!result.ok) showThresholdError(ctx, result.error)
  else clearThresholdError(ctx)
}

function bindThresholdControls(ctx) {
  const { unitSelect, modeSelect, thresholdInput } = ctx.refs

  unitSelect.addEventListener('change', () => {
    // The threshold is always entered in the display unit: relabel the field
    // and move the stored threshold unit along, but keep the typed number
    // exactly as it is (a unit switch never converts it). Sessions are never
    // re-converted. Fires even after navigating away (state-level save).
    refreshThresholdCopy(ctx)
    setSaved(ctx, '')
    clearTimeout(ctx.unitTimer)
    ctx.unitTimer = setTimeout(() => saveUnitChange(ctx), AUTOSAVE_DEBOUNCE_MS)
  })

  modeSelect.addEventListener('change', () => {
    applyThresholdModeInput(ctx)
    refreshThresholdCopy(ctx)
    scheduleThresholdSave(ctx)
  })

  thresholdInput.addEventListener('input', () => {
    refreshThresholdCopy(ctx)
    scheduleThresholdSave(ctx)
  })

  // app.js calls this after restoring a draft so an invalid restored value
  // shows its error again without scheduling a save.
  ctx.el.revalidateThreshold = () => revalidateThreshold(ctx)
  refreshThresholdCopy(ctx)
}

/** Renders the unit/threshold screen and binds its autosave handlers. */
export function renderUnitThresholdView({ settings, onAutosaveSettings, onBack }) {
  const el = document.createElement('section')
  el.className = 'view config-view unit-view'
  const unit = settings?.unit ?? 'yd'
  const thresholdMode = settings?.thresholdMode ?? 'absolute'
  const threshold = settings?.threshold ?? 5
  const isPercent = thresholdMode === 'percent'

  el.innerHTML = unitThresholdFormHtml({ unit, thresholdMode, threshold, isPercent })

  const ctx = createThresholdContext({ el, unit, onAutosaveSettings })
  bindThresholdControls(ctx)
  wireBack(el, onBack)
  return el
}
