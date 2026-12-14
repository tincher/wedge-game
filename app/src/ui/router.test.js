import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createRouter, parseHash, formatRoute } from './router.js'

/** In-memory History/Location pair that dispatches popstate on back/forward. */
function createFakeNavigation(initialHash = '') {
  const listeners = new Map()
  const entries = [{ state: null, hash: initialHash }]
  let position = 0
  const location = { pathname: '/', search: '', hash: initialHash }

  function hashFromUrl(url) {
    return typeof url === 'string' && url.startsWith('#') ? url : ''
  }

  function dispatch() {
    location.hash = entries[position].hash
    for (const listener of listeners.get('popstate') ?? []) listener()
  }

  const history = {
    get state() {
      return entries[position].state
    },
    get length() {
      return entries.length
    },
    get position() {
      return position
    },
    pushState(state, _title, url) {
      entries.splice(position + 1)
      entries.push({ state, hash: hashFromUrl(url) })
      position = entries.length - 1
      location.hash = entries[position].hash
    },
    replaceState(state, _title, url) {
      entries[position] = { state, hash: hashFromUrl(url) }
      location.hash = entries[position].hash
    },
    back() {
      if (position === 0) return
      position -= 1
      dispatch()
    },
    forward() {
      if (position >= entries.length - 1) return
      position += 1
      dispatch()
    },
  }

  const win = {
    addEventListener(type, listener) {
      if (!listeners.has(type)) listeners.set(type, [])
      listeners.get(type).push(listener)
    },
    removeEventListener(type, listener) {
      listeners.set(
        type,
        (listeners.get(type) ?? []).filter((fn) => fn !== listener)
      )
    },
    location,
    history,
  }

  return { win, location, history }
}

function setup(initialHash = '', { keepInitial = false } = {}) {
  const fake = createFakeNavigation(initialHash)
  const routes = []
  const router = createRouter({
    win: fake.win,
    onRoute: (route, meta) => {
      routes.push({ route, meta })
    },
  })
  router.start()
  if (!keepInitial) routes.length = 0
  return { ...fake, router, routes }
}

describe('parseHash / formatRoute', () => {
  const cases = [
    ['', { view: 'setup' }],
    ['#/', { view: 'setup' }],
    ['#/sessions', { view: 'sessions' }],
    ['#/session/abc-1', { view: 'session', sessionId: 'abc-1' }],
    ['#/statistik/abc-1', { view: 'stats', sessionId: 'abc-1' }],
    ['#/statistik', { view: 'stats' }],
    ['#/einstellungen', { view: 'config', configScreen: 'index' }],
    ['#/einstellungen/schlaeger', { view: 'config', configScreen: 'clubs' }],
    ['#/einstellungen/einheit', { view: 'config', configScreen: 'unit' }],
    ['#/einstellungen/sprache', { view: 'config', configScreen: 'voice' }],
    ['#/einstellungen/daten', { view: 'config', configScreen: 'data' }],
    ['#/einstellungen/sync', { view: 'config', configScreen: 'sync' }],
    ['#/datenschutz', { view: 'privacy' }],
  ]

  it.each(cases)('parses %s', (hash, expected) => {
    expect(parseHash(hash)).toEqual(expected)
  })

  it('returns null for unknown fragments so the caller can canonicalize', () => {
    expect(parseHash('#/gibt-es-nicht')).toBeNull()
    expect(parseHash('#/einstellungen/unbekannt')).toBeNull()
    expect(parseHash('#/session')).toBeNull()
    expect(parseHash('#/session/a/b')).toBeNull()
  })

  it.each(cases)('round-trips %s', (_hash, route) => {
    expect(parseHash(formatRoute(route))).toEqual(route)
  })

  it('uses no fragment for setup so the start URL stays the precached /', () => {
    expect(formatRoute({ view: 'setup' })).toBe('')
    expect(formatRoute({ view: 'config', configScreen: 'index' })).toBe('#/einstellungen')
  })

  it('encodes session ids in the fragment', () => {
    const route = { view: 'stats', sessionId: 'a b/c' }
    expect(formatRoute(route)).toBe('#/statistik/a%20b%2Fc')
    expect(parseHash(formatRoute(route))).toEqual(route)
  })
})

describe('createRouter', () => {
  let nav

  beforeEach(() => {
    nav = setup()
  })

  it('applies the initial route once without creating a history entry', () => {
    const deep = setup('#/einstellungen/sync', { keepInitial: true })
    expect(deep.routes).toHaveLength(1)
    expect(deep.routes[0]).toEqual({
      route: { view: 'config', configScreen: 'sync' },
      meta: { initial: true },
    })
    expect(deep.history.length).toBe(1)
  })

  it('canonicalizes the initial URL in place', () => {
    const empty = setup('', { keepInitial: true })
    expect(empty.location.hash).toBe('')
    expect(empty.history.length).toBe(1)
    expect(empty.routes[0].route).toEqual({ view: 'setup' })

    const unknown = setup('#/gibt-es-nicht', { keepInitial: true })
    expect(unknown.location.hash).toBe('')
    expect(unknown.history.length).toBe(1)
    expect(unknown.routes[0].route).toEqual({ view: 'setup' })
  })

  it('pushes exactly one entry per navigation and reports the route', () => {
    nav.router.navigate({ view: 'config', configScreen: 'index' })
    expect(nav.history.length).toBe(2)
    expect(nav.location.hash).toBe('#/einstellungen')
    expect(nav.routes).toHaveLength(1)
    expect(nav.routes[0].route).toEqual({ view: 'config', configScreen: 'index' })

    nav.router.navigate({ view: 'config', configScreen: 'unit' })
    expect(nav.history.length).toBe(3)
    expect(nav.location.hash).toBe('#/einstellungen/einheit')
    expect(nav.routes).toHaveLength(2)
  })

  it('does nothing when navigating to the current route', () => {
    nav.router.navigate({ view: 'sessions' })
    nav.routes.length = 0

    nav.router.navigate({ view: 'sessions' })
    expect(nav.history.length).toBe(2)
    expect(nav.routes).toHaveLength(0)
  })

  it('replaces the entry for replace and keeps the history length', () => {
    nav.router.navigate({ view: 'session', sessionId: 's1' })
    expect(nav.history.length).toBe(2)

    nav.router.replace({ view: 'stats', sessionId: 's1' })
    expect(nav.history.length).toBe(2)
    expect(nav.location.hash).toBe('#/statistik/s1')
    expect(nav.routes.at(-1).route).toEqual({ view: 'stats', sessionId: 's1' })
  })

  it('applies the previous route immediately on back and skips its pop', () => {
    nav.router.navigate({ view: 'config', configScreen: 'index' })
    nav.router.navigate({ view: 'config', configScreen: 'unit' })
    nav.routes.length = 0

    nav.router.back({ view: 'config', configScreen: 'index' })

    // Immediate application (before the asynchronous pop event).
    expect(nav.routes).toHaveLength(1)
    expect(nav.routes[0]).toEqual({
      route: { view: 'config', configScreen: 'index' },
      meta: { initial: false, back: true },
    })
    // history.back() ran (position moved) but its pop did not re-apply.
    expect(nav.history.position).toBe(1)
    expect(nav.location.hash).toBe('#/einstellungen')
    expect(nav.routes).toHaveLength(1)
  })

  it('back on a deep-linked first entry replaces it with the fallback', () => {
    const deep = setup('#/einstellungen/sync')
    deep.routes.length = 0
    deep.router.back({ view: 'config', configScreen: 'index' })

    // No new entry: Back after this leaves the app.
    expect(deep.history.length).toBe(1)
    expect(deep.location.hash).toBe('#/einstellungen')
    expect(deep.routes[0].route).toEqual({ view: 'config', configScreen: 'index' })
  })

  it('back on the first entry to the same route is a no-op', () => {
    const first = setup('')
    first.routes.length = 0
    first.router.back({ view: 'setup' })
    expect(first.history.length).toBe(1)
    expect(first.routes).toHaveLength(0)
  })

  it('applies browser back without writing a new entry', () => {
    nav.router.navigate({ view: 'config', configScreen: 'index' })
    nav.router.navigate({ view: 'config', configScreen: 'unit' })
    nav.routes.length = 0

    nav.history.back()

    expect(nav.routes).toHaveLength(1)
    expect(nav.routes[0].route).toEqual({ view: 'config', configScreen: 'index' })
    expect(nav.routes[0].meta).toEqual({ initial: false, pop: true })
    expect(nav.history.length).toBe(3)
  })

  it('re-applies the route on forward', () => {
    nav.router.navigate({ view: 'config', configScreen: 'index' })
    nav.history.back()
    nav.routes.length = 0

    nav.history.forward()
    expect(nav.location.hash).toBe('#/einstellungen')
    expect(nav.routes).toHaveLength(1)
    expect(nav.routes[0].route).toEqual({ view: 'config', configScreen: 'index' })
  })

  it('canonicalizes an unknown fragment reached through history', () => {
    nav.router.navigate({ view: 'sessions' })
    nav.routes.length = 0
    // Simulate a manually edited fragment: a new entry without our index.
    nav.history.pushState(null, '', '#/gibt-es-nicht')
    nav.history.back()
    nav.history.forward()

    expect(nav.location.hash).toBe('')
    expect(nav.routes.at(-1).route).toEqual({ view: 'setup' })
  })

  it('stops listening after dispose', () => {
    nav.router.navigate({ view: 'sessions' })
    nav.router.dispose()
    nav.routes.length = 0
    nav.history.back()
    expect(nav.routes).toHaveLength(0)
  })
})
