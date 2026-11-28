/**
 * Hash router for the single-page app.
 *
 * The app is an offline-first PWA: the service worker precaches `/` (plus
 * assets) and serves navigations from the cache. Real path routes would need a
 * server-side SPA fallback for every path and would touch that offline shell.
 * A fragment (`#/sessions`) is never sent to the server, so deep links and
 * reloads restore screens offline with the existing precache.
 *
 * URL scheme (German slugs, matching the visible headings):
 *   /                             setup / onboarding
 *   #/session/<sessionId>         running practice session
 *   #/statistik/<sessionId>       session summary
 *   #/sessions                    session list
 *   #/einstellungen               settings index
 *   #/einstellungen/schlaeger     clubs
 *   #/einstellungen/einheit       unit and threshold
 *   #/einstellungen/sprache       voice input
 *   #/einstellungen/daten         data / export
 *   #/einstellungen/sync          sync
 *
 * Setup is the empty fragment so the start URL is exactly the precached `/`.
 */

export const CONFIG_SCREEN_SLUGS = {
  clubs: 'schlaeger',
  unit: 'einheit',
  voice: 'sprache',
  data: 'daten',
  sync: 'sync',
}

const SLUG_TO_CONFIG_SCREEN = Object.fromEntries(
  Object.entries(CONFIG_SCREEN_SLUGS).map(([screen, slug]) => [slug, screen])
)

function decode(segment) {
  try {
    return decodeURIComponent(segment)
  } catch {
    return segment
  }
}

/**
 * Parses a location hash into a route. Returns `null` for an unknown hash –
 * the caller canonicalizes it to the setup route.
 *
 * @param {string} hash e.g. '#/einstellungen/sync' or ''
 * @returns {{ view: string, configScreen?: string, sessionId?: string } | null}
 */
export function parseHash(hash) {
  const path = String(hash ?? '').replace(/^#/, '').replace(/^\/+/, '')
  const parts = path.split('/').filter(Boolean)

  if (parts.length === 0) return { view: 'setup' }

  if (parts[0] === 'sessions' && parts.length === 1) return { view: 'sessions' }

  if (parts[0] === 'session' && parts.length === 2) {
    return { view: 'session', sessionId: decode(parts[1]) }
  }

  if (parts[0] === 'statistik' && parts.length <= 2) {
    return parts.length === 2
      ? { view: 'stats', sessionId: decode(parts[1]) }
      : { view: 'stats' }
  }

  if (parts[0] === 'einstellungen' && parts.length <= 2) {
    if (parts.length === 1) return { view: 'config', configScreen: 'index' }
    const screen = SLUG_TO_CONFIG_SCREEN[parts[1]]
    if (screen) return { view: 'config', configScreen: screen }
  }

  return null
}

/**
 * Formats a route as its canonical fragment. The setup route has no fragment
 * (''), so `history` resolves it to the plain precached `/`.
 */
export function formatRoute(route) {
  switch (route?.view) {
    case 'config': {
      const screen = route.configScreen ?? 'index'
      const slug = CONFIG_SCREEN_SLUGS[screen]
      return slug ? `#/einstellungen/${slug}` : '#/einstellungen'
    }
    case 'sessions':
      return '#/sessions'
    case 'session':
      return route.sessionId ? `#/session/${encodeURIComponent(route.sessionId)}` : '#/session'
    case 'stats':
      return route.sessionId
        ? `#/statistik/${encodeURIComponent(route.sessionId)}`
        : '#/statistik'
    case 'setup':
    default:
      return ''
  }
}

/**
 * Creates the history adapter.
 *
 * Every navigation writes exactly one history entry (push) and hands the route
 * to `onRoute`. Back/forward is read from `popstate`/`hashchange` and applied
 * without writing a new entry.
 *
 * `back(fallbackRoute)` knows the previous route from its own stack: it applies
 * it immediately and then steps the browser back one entry, so in-app back
 * feels synchronous and never creates a duplicate entry. On the first entry
 * (a deep link) it replaces the entry with the fallback instead – Back then
 * leaves the app instead of trapping the user.
 *
 * @param {{ onRoute: (route: object, meta: object) => any, win?: Window }} options
 */
export function createRouter({ onRoute, win = globalThis.window } = {}) {
  const history = win.history
  const location = win.location

  /** Canonical fragment of the applied route. */
  let currentHash = ''
  /** Position in the browser history of this document. */
  let index = 0
  /** Fragments at each index created by this document (previous-route lookup). */
  const stack = []
  /** `index|hash` keys of pops that follow an already applied in-app back. */
  const skipPops = new Set()

  const rawHash = () => location.hash ?? ''
  const urlFor = (hash) => (hash === '' ? `${location.pathname}${location.search}` : hash)

  function syncStack(nextIndex, hash) {
    index = nextIndex
    currentHash = hash
    stack[index] = hash
    stack.length = index + 1
  }

  function readRoute() {
    return parseHash(rawHash()) ?? { view: 'setup' }
  }

  function write(route, mode) {
    const hash = formatRoute(route)
    if (mode === 'push') {
      index += 1
      history.pushState({ wedgeIndex: index }, '', urlFor(hash))
    } else {
      history.replaceState({ wedgeIndex: index }, '', urlFor(hash))
    }
    syncStack(index, hash)
    return hash
  }

  function handlePop() {
    let hash = rawHash()
    const state = history.state
    const nextIndex = Number.isInteger(state?.wedgeIndex) ? state.wedgeIndex : 0

    // The pop that belongs to an in-app back: the screen is already applied.
    if (skipPops.delete(`${nextIndex}|${hash}`)) {
      syncStack(nextIndex, hash)
      return
    }
    if (hash === currentHash && nextIndex === index) return

    let route = parseHash(hash)
    if (!route) {
      // An unknown fragment reached via history is canonicalized in place.
      history.replaceState({ wedgeIndex: nextIndex }, '', urlFor(''))
      hash = ''
      route = { view: 'setup' }
    }

    syncStack(nextIndex, hash)
    onRoute(route, { initial: false, pop: true })
  }

  function start() {
    const state = history.state
    index = Number.isInteger(state?.wedgeIndex) ? state.wedgeIndex : 0
    const route = readRoute()
    const hash = formatRoute(route)
    // Canonicalize the first entry in place: no extra history entry, so Back
    // on the first screen still leaves the app.
    if (hash !== rawHash()) {
      history.replaceState({ wedgeIndex: index }, '', urlFor(hash))
    }
    syncStack(index, hash)
    win.addEventListener('popstate', handlePop)
    win.addEventListener('hashchange', handlePop)
    return onRoute(route, { initial: true })
  }

  function navigate(route, { replace = false } = {}) {
    if (!route) return Promise.resolve()
    const hash = formatRoute(route)
    if (hash === currentHash) return Promise.resolve()
    write(route, replace ? 'replace' : 'push')
    return onRoute(route, { initial: false, replace })
  }

  function back(fallbackRoute) {
    const fallback = fallbackRoute ?? { view: 'setup' }
    if (index <= 0) {
      // Deep link / first entry: replace instead of stacking, so a later
      // browser Back leaves the app.
      return navigate(fallback, { replace: true })
    }

    const targetHash = stack[index - 1] ?? formatRoute(fallback)
    const targetRoute = parseHash(targetHash) ?? { view: 'setup' }
    const targetIndex = index - 1

    // Remember the expected pop before stepping back: applying the route now
    // keeps the screen change synchronous, and the pop must not re-apply it.
    skipPops.add(`${targetIndex}|${targetHash}`)
    syncStack(targetIndex, targetHash)
    history.back()
    return onRoute(targetRoute, { initial: false, back: true })
  }

  function dispose() {
    win.removeEventListener?.('popstate', handlePop)
    win.removeEventListener?.('hashchange', handlePop)
  }

  return {
    start,
    navigate,
    back,
    replace: (route) => navigate(route, { replace: true }),
    readRoute,
    dispose,
  }
}
