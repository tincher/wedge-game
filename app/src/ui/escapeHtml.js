/**
 * Escapes a data value for insertion into markup (text and attribute
 * contexts). Stored values stay raw; escaping happens exactly once, at the
 * render boundary – never on save, so exports and sync keep the original.
 *
 * `null`/`undefined` become the empty string so a missing name never renders
 * the literal text "undefined". Non-strings are coerced with String().
 */
export function escapeHtml(value) {
  if (value === null || value === undefined) return ''
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}