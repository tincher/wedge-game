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
 *   #/datenschutz                 privacy notice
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

/** The canonical fallback route; a fresh object per call, like parsed routes. */
function setupRoute() {
  return { view: 'setup' }
}

function decode(segment) {
  try {
    return decodeURIComponent(segment)
  } catch {
    return segment
  }
}

/**
 * The router's bookkeeping: history/location handles plus its own position and
 * the fragments it created.
 *
 * `stack` maps a browser-history index to the fragment this document wrote
 * there (previous-route lookup); `skipPops` remembers pops that follow an
 * already applied in-app back.
 */
function createHistoryTrack(win, onRoute) {
  const track = {
    win,
    history: win.history,
    location: win.location,
    onRoute,
    currentHash: '',
    index: 0,
    stack: [],
    skipPops: new Set(),
  }
  track.handlePop = () => handlePop(track)
  return track
}

const rawHash = (track) => track.location.hash ?? ''
const urlFor = (track, hash) =>
  hash === '' ? `${track.location.pathname}${track.location.search}` : hash
const popKey = (index, hash) => `${index}|${hash}`

function syncStack(track, nextIndex, hash) {
  track.index = nextIndex
  track.currentHash = hash
  track.stack[nextIndex] = hash
  track.stack.length = nextIndex + 1
}

function readRoute(track) {
  return parseHash(rawHash(track)) ?? setupRoute()
}

/** Writes one history entry and keeps the track at that position. */
function writeEntry(track, route, mode) {
  const hash = formatRoute(route)
  if (mode === 'push') {
    track.index += 1
    track.history.pushState({ wedgeIndex: track.index }, '', urlFor(track, hash))
  } else {
    track.history.replaceState({ wedgeIndex: track.index }, '', urlFor(track, hash))
  }
  syncStack(track, track.index, hash)
  return hash
}

/** Applies a popstate/hashchange without writing a new entry. */
function handlePop(track) {
  let hash = rawHash(track)
  const state = track.history.state
  const nextIndex = Number.isInteger(state?.wedgeIndex) ? state.wedgeIndex : 0

  // The pop that belongs to an in-app back: the screen is already applied.
  if (track.skipPops.delete(popKey(nextIndex, hash))) {
    syncStack(track, nextIndex, hash)
    return
  }
  if (hash === track.currentHash && nextIndex === track.index) return

  let route = parseHash(hash)
  if (!route) {
    // An unknown fragment reached via history is canonicalized in place.
    track.history.replaceState({ wedgeIndex: nextIndex }, '', urlFor(track, ''))
    hash = ''
    route = setupRoute()
  }

  syncStack(track, nextIndex, hash)
  track.onRoute(route, { initial: false, pop: true })
}

function startRouter(track) {
  const state = track.history.state
  track.index = Number.isInteger(state?.wedgeIndex) ? state.wedgeIndex : 0
  const route = readRoute(track)
  const hash = formatRoute(route)
  // Canonicalize the first entry in place: no extra history entry, so Back
  // on the first screen still leaves the app.
  if (hash !== rawHash(track)) {
    track.history.replaceState({ wedgeIndex: track.index }, '', urlFor(track, hash))
  }
  syncStack(track, track.index, hash)
  track.win.addEventListener('popstate', track.handlePop)
  track.win.addEventListener('hashchange', track.handlePop)
  return track.onRoute(route, { initial: true })
}

function navigateTo(track, route, { replace = false } = {}) {
  if (!route) return Promise.resolve()
  const hash = formatRoute(route)
  if (hash === track.currentHash) return Promise.resolve()
  writeEntry(track, route, replace ? 'replace' : 'push')
  return track.onRoute(route, { initial: false, replace })
}

function goBack(track, fallbackRoute) {
  const fallback = fallbackRoute ?? setupRoute()
  if (track.index <= 0) {
    // Deep link / first entry: replace instead of stacking, so a later
    // browser Back leaves the app.
    return navigateTo(track, fallback, { replace: true })
  }

  const targetHash = track.stack[track.index - 1] ?? formatRoute(fallback)
  const targetRoute = parseHash(targetHash) ?? setupRoute()
  const targetIndex = track.index - 1

  // Remember the expected pop before stepping back: applying the route now
  // keeps the screen change synchronous, and the pop must not re-apply it.
  track.skipPops.add(popKey(targetIndex, targetHash))
  syncStack(track, targetIndex, targetHash)
  track.history.back()
  return track.onRoute(targetRoute, { initial: false, back: true })
}

function disposeRouter(track) {
  track.win.removeEventListener?.('popstate', track.handlePop)
  track.win.removeEventListener?.('hashchange', track.handlePop)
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

  if (parts[0] === 'datenschutz' && parts.length === 1) return { view: 'privacy' }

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
 *
 * @param {{ view: string, configScreen?: string, sessionId?: string }} route
 * @returns {string}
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
    case 'privacy':
      return '#/datenschutz'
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
 * @returns {{ start: () => any, navigate: Function, back: Function, replace: Function, readRoute: Function, dispose: Function }}
 */
export function createRouter({ onRoute, win = globalThis.window } = {}) {
  const track = createHistoryTrack(win, onRoute)
  return {
    start: () => startRouter(track),
    navigate: (route, options) => navigateTo(track, route, options),
    back: (fallbackRoute) => goBack(track, fallbackRoute),
    replace: (route) => navigateTo(track, route, { replace: true }),
    readRoute: () => readRoute(track),
    dispose: () => disposeRouter(track),
  }
}
