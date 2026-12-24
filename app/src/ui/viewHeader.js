import { t } from '../i18n/index.js'

/**
 * Markup of the shared header for every sub-screen (Sessions, session summary
 * and all settings screens).
 *
 * The settings header is the reference: a 44x44 chevron on the left, a centred
 * one-line title as the only in-flow child and an optional header action on the
 * right. At normal text (> 20em container width) the title is the only in-flow
 * element; back and action sit absolutely in the side columns. On settings
 * screens below that threshold (320 px / 200 % text, see `style.css`) the title
 * wraps inside the chevron columns and the action becomes a full-width row
 * below it. A visible "← Zurück" cannot coexist with the centred title at
 * 390 px (the label needs ~103 px, the side column only ~76 px), so the back
 * control is a 44x44 chevron with an accessible name. The header keeps one
 * height on all screens instead of growing to 75 px on three.
 *
 * Each screen passes its own `backId` (`#config-back`, `#back-to-setup`,
 * `#stats-back`) so E2E helpers never click the wrong screen's chevron. The
 * `h1` is `tabindex="-1"` so `focusViewHeading` can focus it after navigation.
 */

/**
 * @param {Object} options
 * @param {string} options.title - Visible, single-line heading text.
 * @param {string} options.backId - Id of the back chevron.
 * @param {string} [options.actionHtml] - Right header slot; a spacer when absent.
 * @returns {string} Header markup.
 */
export function renderViewHeader({ title, backId, actionHtml }) {
  const action = actionHtml ?? '<span class="settings-header-spacer" aria-hidden="true"></span>'
  const back = t('common.back')
  return `
    <header class="view-header settings-header">
      <button type="button" class="btn btn-secondary settings-back" id="${backId}" aria-label="${back}" title="${back}">←</button>
      <h1 tabindex="-1">${title}</h1>
      ${action}
    </header>
  `
}
