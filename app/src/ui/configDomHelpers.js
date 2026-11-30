/**
 * Shared DOM plumbing of the settings views: the header/back chrome, switch
 * state sync and the focus targets used after navigation and saves.
 */
import { renderViewHeader } from './viewHeader.js'

/** Settings header; same markup and classes as the Sessions and summary views. */
export function settingsHeader(title, rightHtml) {
  return renderViewHeader({ title, backId: 'config-back', actionHtml: rightHtml })
}

/** Wires the header's back chevron to the navigation callback. */
export function wireBack(el, onBack) {
  el.querySelector('#config-back')?.addEventListener('click', onBack)
}

/**
 * Re-applies `aria-checked` from the native checkedness. `restoreConfigDraft`
 * (and the sessionStorage mirror) only set `.checked`; without this the ARIA
 * state of a restored switch would lie until the next change.
 */
export function refreshSwitchStates(root) {
  const switches = root?.querySelectorAll?.('input[role="switch"]') ?? []
  for (const input of switches) {
    input.setAttribute('aria-checked', String(input.checked))
  }
}

/** Focuses the heading of the freshly rendered view (navigation target). */
export function focusViewHeading(root) {
  const heading = root?.querySelector?.('.view h1') ?? null
  if (!heading) return false
  try {
    heading.focus({ preventScroll: true })
  } catch {
    heading.focus()
  }
  return true
}

/** Focuses the row of a saved/restored club (the visible result of the save). */
export function focusClubRow(root, clubId) {
  if (!clubId) return false
  const row = root?.querySelector?.(`.club-list li[data-id="${clubId}"] .club-row-main`) ?? null
  if (!row) return false
  try {
    row.focus({ preventScroll: true })
  } catch {
    row.focus()
  }
  return true
}
