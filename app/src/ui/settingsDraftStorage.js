/**
 * sessionStorage mirror for settings drafts (navigation safety).
 *
 * A full page reload never runs `render()`: the one-time service-worker
 * `controllerchange` reload and an iOS tab restore are navigations, so the
 * in-memory capture in `configDraft.js` cannot help there. This module owns the
 * persisted copy. It is deliberately standalone so the sections of the settings
 * view can move to new screens with one call each:
 *
 *   saveDraft('settings', container)     // after an edit (debounced binder below)
 *   restoreDraft('settings', container)  // when the view is built
 *   clearDraft('settings')               // on successful save / leaving the view
 *
 * Storage layout – one entry per scope, keyed by field id so the order of
 * fields does not matter:
 *
 *   wedge.draft.<scope>        -> { "<field-id>": "<value>" | <checked boolean> }
 *   wedge.draft.<scope>.focus  -> { id, selectionStart?, selectionEnd?, selectionDirection? }
 *
 * SECURITY RULE: the sync secret is a credential and is NEVER persisted – not
 * even in per-tab sessionStorage. `#settings-sync-secret` is excluded by field
 * id in `SECRET_FIELD_IDS` below; that rule travels with this module when the
 * sync settings move to their own screen. Removing the entry leaks the secret.
 */
export const DRAFT_KEY_PREFIX = 'wedge.draft.'

const SECRET_FIELD_IDS = new Set(['settings-sync-secret'])
const DRAFT_DEBOUNCE_MS = 200
const FIELD_SELECTOR = 'input, select, textarea'

function isSecretField(id) {
  return SECRET_FIELD_IDS.has(id)
}

function resolveStorage(storage) {
  if (storage !== undefined) return storage
  try {
    return globalThis.sessionStorage ?? null
  } catch {
    // Storage can be unavailable (sandboxed frame, blocked cookies).
    return null
  }
}

function valuesKey(scope) {
  return `${DRAFT_KEY_PREFIX}${scope}`
}

function focusKey(scope) {
  return `${DRAFT_KEY_PREFIX}${scope}.focus`
}

/**
 * Persists the current field values of `root`, keyed by field id, plus the
 * focused field. Best-effort: a full or blocked storage never breaks typing.
 *
 * @param {string} scope storage scope, e.g. 'settings'
 * @param {ParentNode} root container holding the view's fields
 * @param {Storage | null} [storage] overrides sessionStorage (tests)
 */
export function saveDraft(scope, root, storage) {
  const store = resolveStorage(storage)
  if (!store) return

  const values = {}
  for (const field of root?.querySelectorAll?.(FIELD_SELECTOR) ?? []) {
    if (!field.id || isSecretField(field.id)) continue
    values[field.id] =
      field.type === 'checkbox' || field.type === 'radio' ? Boolean(field.checked) : field.value
  }

  const doc = root?.ownerDocument
  const active = doc?.activeElement
  let focus = null
  if (active && active !== doc?.body && active.id && !isSecretField(active.id) && root.contains(active)) {
    focus = { id: active.id }
    try {
      if (typeof active.selectionStart === 'number') {
        focus.selectionStart = active.selectionStart
        focus.selectionEnd = active.selectionEnd
        focus.selectionDirection = active.selectionDirection
      }
    } catch {
      // No selection support – restore the focus without a caret.
    }
  }

  try {
    store.setItem(valuesKey(scope), JSON.stringify(values))
    if (focus) {
      store.setItem(focusKey(scope), JSON.stringify(focus))
    } else {
      store.removeItem(focusKey(scope))
    }
  } catch {
    // Quota/private mode: the in-memory draft still protects the render path.
  }
}

/**
 * Re-applies a persisted draft to a freshly built view and focuses the field
 * that had the caret. Unrelated fields (and the secret) are ignored.
 *
 * @param {string} scope storage scope, e.g. 'settings'
 * @param {ParentNode} root container holding the freshly built view
 * @param {Storage | null} [storage] overrides sessionStorage (tests)
 * @returns {boolean} whether a draft was restored
 */
export function restoreDraft(scope, root, storage) {
  const store = resolveStorage(storage)
  if (!store || !root) return false

  let rawValues = null
  try {
    rawValues = store.getItem(valuesKey(scope))
  } catch {
    return false
  }
  if (!rawValues) return false

  let values
  try {
    values = JSON.parse(rawValues)
  } catch {
    return false
  }
  if (!values || typeof values !== 'object' || Array.isArray(values)) return false

  const byId = new Map()
  for (const el of root.querySelectorAll?.('[id]') ?? []) {
    byId.set(el.id, el)
  }

  const ids = Object.keys(values)
  for (const id of ids) {
    if (isSecretField(id)) continue
    const el = byId.get(id)
    if (!el) continue
    const value = values[id]
    if (typeof value === 'boolean') {
      el.checked = value
    } else if (typeof value === 'string' && el.value !== value) {
      el.value = value
    }
  }

  let focus = null
  try {
    focus = JSON.parse(store.getItem(focusKey(scope)) ?? 'null')
  } catch {
    focus = null
  }
  const target = focus && typeof focus.id === 'string' ? byId.get(focus.id) : null
  if (!target || target.disabled) return ids.length > 0

  try {
    // preventScroll keeps the view where the user was reading; a rebuild can
    // otherwise jump the settings page back to the top on a phone.
    target.focus({ preventScroll: true })
  } catch {
    target.focus()
  }
  if (target && typeof focus.selectionStart === 'number') {
    try {
      target.setSelectionRange(focus.selectionStart, focus.selectionEnd, focus.selectionDirection)
    } catch {
      // Inputs without selection support (type=number) are fine without a caret.
    }
  }

  return ids.length > 0
}

/**
 * Drops the persisted draft (values and focus).
 *
 * @param {string} scope storage scope, e.g. 'settings'
 * @param {Storage | null} [storage] overrides sessionStorage (tests)
 */
export function clearDraft(scope, storage) {
  const store = resolveStorage(storage)
  if (!store) return
  try {
    store.removeItem(valuesKey(scope))
    store.removeItem(focusKey(scope))
  } catch {
    // Nothing to clear when storage is unavailable.
  }
}

/**
 * Debounced `saveDraft` for live edits. Listens on `root` (the app container,
 * which survives renders) so one listener covers the view and all its rebuilds.
 * `isActive` keeps other views (session input, stats) from writing drafts.
 * A hidden page / pagehide flushes immediately: iOS may suspend the app without
 * another input event.
 *
 * @param {string} scope storage scope, e.g. 'settings'
 * @param {ParentNode} root app container
 * @param {{isActive?: () => boolean, storage?: Storage | null, debounceMs?: number}} [options]
 * @returns {{flush: () => void, cancel: () => void, detach: () => void}}
 */
export function persistDraftOnInput(scope, root, options = {}) {
  const { isActive = () => true, storage, debounceMs = DRAFT_DEBOUNCE_MS } = options
  let timer = null

  const cancel = () => {
    if (timer) clearTimeout(timer)
    timer = null
  }
  const flush = () => {
    cancel()
    if (isActive()) saveDraft(scope, root, storage)
  }
  const schedule = () => {
    if (!isActive()) return
    if (timer) clearTimeout(timer)
    timer = setTimeout(flush, debounceMs)
  }
  const onVisibilityChange = () => {
    if (root.ownerDocument?.visibilityState === 'hidden') flush()
  }

  root.addEventListener('input', schedule)
  // Selects and checkboxes are reliable through `change` on older iOS Safari.
  root.addEventListener('change', schedule)
  const win = root.ownerDocument?.defaultView
  win?.addEventListener('pagehide', flush)
  root.ownerDocument?.addEventListener('visibilitychange', onVisibilityChange)

  return {
    flush,
    cancel,
    detach() {
      cancel()
      root.removeEventListener('input', schedule)
      root.removeEventListener('change', schedule)
      win?.removeEventListener('pagehide', flush)
      root.ownerDocument?.removeEventListener('visibilitychange', onVisibilityChange)
    },
  }
}
