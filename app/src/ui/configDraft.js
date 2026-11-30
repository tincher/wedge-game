/**
 * Draft safety for the settings view across a full re-render.
 *
 * A full render rebuilds the settings view from the *stored* settings, which
 * would throw away whatever the user had typed (most visibly a server URL that
 * reverted to the stored value in the middle of a typo fix). This module owns
 * the in-memory side: before `render()` clears the container the live field
 * values and the focused element are captured, and after the fresh view is
 * built they are re-applied.
 *
 * Scope: every `input`, `select` and `textarea` with an id inside the settings
 * view (the club form included), plus the focused element and its caret.
 * The sessionStorage mirror across reloads lives in `settingsDraftStorage.js`.
 */
const FIELD_SELECTOR = 'input, select, textarea'

function getView(root) {
  return root?.querySelector?.('.config-view') ?? null
}

function indexById(view) {
  const elements = new Map()
  for (const el of view.querySelectorAll('[id]')) {
    elements.set(el.id, el)
  }
  return elements
}

function captureFields(view) {
  const fields = []
  for (const field of view.querySelectorAll(FIELD_SELECTOR)) {
    if (!field.id) continue
    const captured = { id: field.id }
    if (field.type === 'checkbox' || field.type === 'radio') {
      captured.checked = Boolean(field.checked)
    } else {
      captured.value = field.value
    }
    fields.push(captured)
  }
  return fields
}

function captureFocus(view) {
  const doc = view.ownerDocument
  const active = doc?.activeElement
  if (!active || active === doc?.body || !active.id || !view.contains(active)) return null

  const focus = { id: active.id }
  // Caret position is only exposed by text-like inputs; number/url inputs
  // may throw on access in some browsers, so this stays best-effort.
  try {
    if (typeof active.selectionStart === 'number') {
      focus.selectionStart = active.selectionStart
      focus.selectionEnd = active.selectionEnd
      focus.selectionDirection = active.selectionDirection
    }
  } catch {
    // No selection support – restore the value/focus without a caret.
  }
  return focus
}

function applyFields(byId, fields) {
  for (const field of fields) {
    const el = byId.get(field.id)
    if (!el) continue
    if (field.checked !== undefined) {
      el.checked = field.checked
    } else if (el.value !== field.value) {
      el.value = field.value
    }
  }
}

/**
 * Focuses the previously focused element again (when it still exists).
 *
 * On iOS the keyboard does not always reopen for a programmatic `focus()`
 * outside a user gesture; the typed values are the guarantee, the focus and
 * caret are the best-effort extra.
 */
function focusRestoredField(byId, focus) {
  if (!focus) return
  const target = byId.get(focus.id)
  if (!target || target.disabled) return

  try {
    // preventScroll keeps the view where the user was reading; a rebuild can
    // otherwise jump the settings page back to the top on a phone.
    target.focus({ preventScroll: true })
  } catch {
    target.focus()
  }

  if (focus.selectionStart === undefined) return
  try {
    target.setSelectionRange(focus.selectionStart, focus.selectionEnd, focus.selectionDirection)
  } catch {
    // Inputs without selection support (type=number) are fine without a caret.
  }
}

/**
 * Captures the live values and the focus of the rendered settings view.
 * Returns `null` when no settings view is in the DOM (nothing to preserve).
 *
 * @param {ParentNode} root container holding the rendered view
 * @returns {{fields: Array<{id: string, value?: string, checked?: boolean}>, focus: {id: string, selectionStart?: number, selectionEnd?: number, selectionDirection?: string} | null} | null}
 */
export function captureConfigDraft(root) {
  const view = getView(root)
  if (!view) return null
  return { fields: captureFields(view), focus: captureFocus(view) }
}

/**
 * Re-applies a captured draft to a freshly rendered settings view and focuses
 * the same element again (when it still exists).
 *
 * @param {ParentNode} root container holding the freshly rendered view
 * @param {ReturnType<typeof captureConfigDraft>} draft
 */
export function restoreConfigDraft(root, draft) {
  if (!draft) return
  const view = getView(root)
  if (!view) return

  const byId = indexById(view)
  applyFields(byId, draft.fields)
  focusRestoredField(byId, draft.focus)
}
