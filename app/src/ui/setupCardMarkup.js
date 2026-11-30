/**
 * Markup builders for the setup screen: shared header and footer, the empty
 * state without clubs and the pre-shot card.
 *
 * Strings only. The card's state lives in `setupView.js`, which fills the
 * placeholders (values, selection, errors) after this markup is in the DOM.
 */

/** Header of the setup screen; the only heading on the start screen. */
export function renderSetupHeader() {
  return `
    <header class="view-header setup-header">
      <h1 tabindex="-1">Neue Session</h1>
    </header>
  `
}

/** Footer navigation of the card ("Sessions" and "Einstellungen"). */
export function renderSetupFooter() {
  return `
    <div class="setup-footer">
      <button type="button" class="btn btn-secondary" id="open-sessions">Sessions</button>
      <button type="button" class="btn btn-secondary" id="open-config">Einstellungen</button>
    </div>
  `
}

/** The card without clubs: the only action creates the first club. */
export function renderSetupEmptyMarkup() {
  return `
    ${renderSetupHeader()}
    <section class="pre-shot pre-shot-empty">
      <p class="setup-empty-title">Noch kein Schläger</p>
      <div class="pre-shot-actions">
        <button type="button" class="btn btn-primary btn-large" id="start-session">Ersten Schläger anlegen</button>
        <p class="hint">Ohne Schläger kann keine Session starten.</p>
        ${renderSetupFooter()}
      </div>
    </section>
  `
}

function renderClubSection(model) {
  return `
    <p class="setup-origin" id="setup-origin" hidden>Wie letzte Session</p>

    <div class="setup-club">
      <span class="setup-club-name" id="setup-club-name"></span>
      <button type="button" class="btn btn-secondary setup-change" id="club-disclosure" aria-expanded="${model.clubOpened ? 'true' : 'false'}" aria-controls="club-select-row">Schläger ändern</button>
    </div>
    <div class="setup-field-group" id="club-select-row" ${model.clubOpened ? '' : 'hidden'}>
      <label class="field-label" for="club-select">Schläger</label>
      <select id="club-select"></select>
    </div>
  `
}

function renderRangeSummary(unit) {
  return `
    <div class="setup-display">
      <span class="setup-range" id="setup-range-value"></span>
      <span class="setup-range-unit" id="setup-range-unit">${unit}</span>
    </div>
    <p class="setup-facts" id="setup-facts"></p>
    <div class="setup-adjusts">
      <p class="setup-adjust" id="range-adjust" hidden>Range angepasst · <button type="button" class="setup-reset" id="range-reset">zurücksetzen</button></p>
      <p class="setup-adjust" id="tolerance-adjust" hidden>Toleranz angepasst · <button type="button" class="setup-reset" id="tolerance-reset">zurücksetzen</button></p>
    </div>
  `
}

function renderModeSection() {
  return `
    <div class="segment-group" role="radiogroup" aria-labelledby="mode-label">
      <span class="segment-label" id="mode-label">Modus</span>
      <label class="segment">
        <input type="radio" name="mode" value="carry">
        <span class="segment-face">Carry</span>
      </label>
      <label class="segment">
        <input type="radio" name="mode" value="total">
        <span class="segment-face">Total</span>
      </label>
    </div>
  `
}

function renderRangeSection({ unit, maxRange, voiceEnabled, model }) {
  const voiceLimitHint = voiceEnabled ? ' (Grenze der Spracheingabe)' : ''
  return `
    <button type="button" class="setup-disclosure" id="range-disclosure" aria-expanded="${model.rangeOpened ? 'true' : 'false'}" aria-controls="range-fields">Range anpassen</button>
    <fieldset class="setup-fields" id="range-fields" ${model.rangeOpened ? '' : 'hidden'}>
      <legend>Range</legend>
      <div class="field-row">
        <div>
          <label class="field-label" for="range-min">Min</label>
          <input id="range-min" type="number" inputmode="numeric" min="1" max="${maxRange}" step="1" aria-describedby="range-unit-hint range-error">
        </div>
        <div>
          <label class="field-label" for="range-max">Max</label>
          <input id="range-max" type="number" inputmode="numeric" min="1" max="${maxRange}" step="1" aria-describedby="range-unit-hint range-error">
        </div>
      </div>
      <p class="hint" id="range-unit-hint">Werte von 1 bis ${maxRange} ${unit}${voiceLimitHint}.</p>
      <p class="error" id="range-error" role="alert" hidden></p>
    </fieldset>
  `
}

function renderToleranceSection(model) {
  return `
    <div class="tolerance-row">
      <p class="tolerance-readonly" id="tolerance-readonly">Toleranz <span id="tolerance-display"></span></p>
      <button type="button" class="btn btn-secondary setup-change" id="tolerance-disclosure" aria-expanded="${model.toleranceOpened ? 'true' : 'false'}" aria-controls="tolerance-fields" aria-label="Toleranz ändern">ändern</button>
    </div>
    <fieldset class="setup-fields" id="tolerance-fields" ${model.toleranceOpened ? '' : 'hidden'}>
      <legend>Toleranz</legend>
      <label class="field-label" for="tolerance-mode">Modus</label>
      <select id="tolerance-mode">
        <option value="absolute">Absolut</option>
        <option value="percent">Prozentual vom Ziel</option>
      </select>
      <div class="field-row">
        <div>
          <label class="field-label" for="tolerance-value">Wert</label>
          <input id="tolerance-value" type="text" inputmode="decimal" autocomplete="off" aria-describedby="tolerance-unit-hint tolerance-error">
        </div>
        <span class="unit-label" id="tolerance-unit" aria-hidden="true"></span>
      </div>
      <p class="hint" id="tolerance-unit-hint"></p>
      <p class="error" id="tolerance-error" role="alert" hidden></p>
    </fieldset>
  `
}

function renderActionsSection() {
  return `
    <div class="pre-shot-actions">
      <p class="sr-only" id="start-reason"></p>
      <button type="button" class="btn btn-primary btn-large" id="start-session" aria-describedby="start-reason">Session starten</button>
      ${renderSetupFooter()}
    </div>
  `
}

/**
 * The pre-shot card with both disclosures. Their open state comes from the
 * model so a re-render does not close a panel the user just opened.
 *
 * @param {{ unit: string, maxRange: number, voiceEnabled: boolean, model: object }} options
 * @returns {string} Card markup.
 */
export function renderSetupCardMarkup({ unit, maxRange, voiceEnabled, model }) {
  return `
    ${renderSetupHeader()}
    <section class="pre-shot">
      ${renderClubSection(model)}
      ${renderRangeSummary(unit)}
      ${renderModeSection()}
      ${renderRangeSection({ unit, maxRange, voiceEnabled, model })}
      ${renderToleranceSection(model)}
      ${renderActionsSection()}
    </section>
  `
}
