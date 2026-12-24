/**
 * "Einheit und Toleranz" screen: unit, display language and threshold mode with
 * autosave and a validation gate for the threshold value.
 */
import { i18n, t } from '../i18n/index.js'
import { thresholdHintText, unitLabel } from './configLabels.js'
import { settingsHeader, wireBack } from './configDomHelpers.js'

const AUTOSAVE_DEBOUNCE_MS = 400

function unitThresholdFormHtml({ unit, thresholdMode, threshold, isPercent, language }) {
  return `
    ${settingsHeader(t('config.unit.title'))}
    <form class="settings-form" id="unit-threshold-form" novalidate>
      <div class="field">
        <label for="settings-unit">${t('config.unit.displayUnit')}</label>
        <select id="settings-unit">
          <option value="yd" ${unit === 'yd' ? 'selected' : ''}>${unitLabel('yd')}</option>
          <option value="m" ${unit === 'm' ? 'selected' : ''}>${unitLabel('m')}</option>
        </select>
      </div>

      <div class="field">
        <label for="settings-language">${t('config.unit.language')}</label>
        <select id="settings-language">
          <option value="de" ${language === 'de' ? 'selected' : ''}>${t('languages.de')}</option>
          <option value="en" ${language === 'en' ? 'selected' : ''}>${t('languages.en')}</option>
        </select>
        <p class="hint">${t('config.unit.languageHint')}</p>
      </div>

      <div class="field">
        <label for="settings-threshold-mode">${t('config.unit.thresholdMode')}</label>
        <select id="settings-threshold-mode">
          <option value="absolute" ${thresholdMode === 'absolute' ? 'selected' : ''}>${t('config.unit.absoluteDistance')}</option>
          <option value="percent" ${isPercent ? 'selected' : ''}>${t('config.unit.percentOfTarget')}</option>
        </select>
      </div>

      <div class="field">
        <label for="settings-threshold" id="settings-threshold-label">${t('config.unit.thresholdLabel', { unit: isPercent ? '%' : unitLabel(unit) })}</label>
        <input id="settings-threshold" type="number" inputmode="${isPercent ? 'decimal' : 'numeric'}" min="${isPercent ? '0.1' : '1'}" step="${isPercent ? 'any' : '1'}" value="${threshold}" aria-describedby="settings-threshold-error settings-threshold-hint">
        <p class="error hidden" id="settings-threshold-error">${t('errors.form.thresholdAbsolute')}</p>
        <p class="hint" id="settings-threshold-hint"></p>
      </div>
      <p class="saved-feedback" id="unit-saved" role="status" aria-live="polite"></p>
    </form>
  `
}

function createThresholdContext({ el, unit, onAutosaveSettings, onChangeLanguage }) {
  return {
    el,
    unit,
    onAutosaveSettings,
    onChangeLanguage,
    thresholdTimer: null,
    unitTimer: null,
    languageTimer: null,
    refs: {
      unitSelect: el.querySelector('#settings-unit'),
      languageSelect: el.querySelector('#settings-language'),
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
  thresholdLabel.textContent = t('config.unit.thresholdLabel', {
    unit: percent ? '%' : unitLabel(displayUnit(ctx)),
  })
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
    return { ok: false, error: t('errors.form.thresholdPositive') }
  }
  if (!percent && !Number.isInteger(value)) {
    return { ok: false, error: t('errors.form.thresholdInteger') }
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
      if (ctx.el.isConnected) setSaved(ctx, t('common.saved'))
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
      if (ctx.el.isConnected) setSaved(ctx, t('common.saved'))
    })
    .catch(() => {})
}

function revalidateThreshold(ctx) {
  const result = validateThreshold(ctx)
  if (!result.ok) showThresholdError(ctx, result.error)
  else clearThresholdError(ctx)
}

function bindThresholdControls(ctx) {
  const { unitSelect, languageSelect, modeSelect, thresholdInput } = ctx.refs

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

  languageSelect.addEventListener('change', () => {
    // The switch is visible immediately; the persist runs through the same
    // debounce as unit and threshold (no save button on this screen).
    setSaved(ctx, '')
    clearTimeout(ctx.languageTimer)
    ctx.languageTimer = setTimeout(() => {
      Promise.resolve(ctx.onChangeLanguage?.(languageSelect.value)).catch(() => {})
    }, AUTOSAVE_DEBOUNCE_MS)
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
export function renderUnitThresholdView({ settings, onAutosaveSettings, onChangeLanguage, onBack }) {
  const el = document.createElement('section')
  el.className = 'view config-view unit-view'
  const unit = settings?.unit ?? 'yd'
  const thresholdMode = settings?.thresholdMode ?? 'absolute'
  const threshold = settings?.threshold ?? 5
  const isPercent = thresholdMode === 'percent'
  const language = settings?.language ?? i18n.language

  el.innerHTML = unitThresholdFormHtml({ unit, thresholdMode, threshold, isPercent, language })

  const ctx = createThresholdContext({ el, unit, onAutosaveSettings, onChangeLanguage })
  bindThresholdControls(ctx)
  wireBack(el, onBack)
  return el
}
