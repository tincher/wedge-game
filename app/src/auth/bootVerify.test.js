import { describe, it, expect, vi } from 'vitest'
import { getAccount } from '../repos/accountRepo.js'
import { handleBootVerify, parseVerifyCode, stripVerifyFragment } from './bootVerify.js'

const ORIGIN = 'https://wedge.example'

/** A URL-backed location/history pair: replaceState really changes the URL. */
function createNavigation(initial = '/') {
  const url = new URL(initial, ORIGIN)
  const location = {
    get hash() {
      return url.hash
    },
    set hash(value) {
      url.hash = value
    },
    get pathname() {
      return url.pathname
    },
    get search() {
      return url.search
    },
  }
  const history = {
    state: { wedgeIndex: 0 },
    replaceState(state, _title, next) {
      history.state = state
      const parsed = new URL(next, ORIGIN)
      url.pathname = parsed.pathname
      url.search = parsed.search
      url.hash = parsed.hash
    },
  }
  return { url, location, history }
}

const SESSION = {
  token: 'session-token',
  expiresAt: '2026-12-04T00:00:00Z',
  user: { id: 'user-1', email: 'a@example.com' },
}

describe('parseVerifyCode', () => {
  it('reads the code from a verify fragment', () => {
    expect(parseVerifyCode('#verify=abc123')).toBe('abc123')
    expect(parseVerifyCode('#verify=abc-123_def')).toBe('abc-123_def')
    expect(parseVerifyCode('#verify=abc&other=1')).toBe('abc')
  })

  it('ignores app routes and empty codes', () => {
    expect(parseVerifyCode('#/einstellungen/sync')).toBeNull()
    expect(parseVerifyCode('#verify=')).toBeNull()
    expect(parseVerifyCode('')).toBeNull()
    expect(parseVerifyCode(undefined)).toBeNull()
    expect(parseVerifyCode('verify=abc')).toBeNull()
  })
})

describe('stripVerifyFragment', () => {
  it('removes the fragment in place and keeps path and query', () => {
    const { url, location, history } = createNavigation('/app?x=1#verify=abc')
    expect(stripVerifyFragment({ location, history })).toBe(true)
    expect(url.pathname).toBe('/app')
    expect(url.search).toBe('?x=1')
    expect(url.hash).toBe('')
    expect(history.state).toEqual({ wedgeIndex: 0 })
  })

  it('leaves a normal route untouched', () => {
    const { url, location, history } = createNavigation('/#/sessions')
    expect(stripVerifyFragment({ location, history })).toBe(false)
    expect(url.hash).toBe('#/sessions')
  })
})

describe('handleBootVerify', () => {
  it('calls verify exactly once, stores the session and strips the code', async () => {
    const { url, location, history } = createNavigation('/#verify=code-1')
    const verify = vi.fn(async ({ code }) => {
      // The fragment is already gone while the request runs: a reload can
      // never replay the code and the address bar never shows it.
      expect(code).toBe('code-1')
      expect(url.hash).toBe('')
      return SESSION
    })

    const result = await handleBootVerify({
      settings: { serverUrl: 'https://sync.example.test' },
      verify,
      location,
      history,
    })

    expect(verify).toHaveBeenCalledTimes(1)
    expect(verify).toHaveBeenCalledWith({
      serverUrl: 'https://sync.example.test',
      code: 'code-1',
    })
    expect(result.account).toMatchObject({
      token: 'session-token',
      email: 'a@example.com',
      signedIn: true,
    })
    expect(url.hash).toBe('')
    // The session really reached the account store (not the settings record).
    expect((await getAccount()).token).toBe('session-token')
  })

  it('shows the server error, stores nothing and still strips the fragment', async () => {
    const { url, location, history } = createNavigation('/#verify=used-code')
    const store = vi.fn()
    const result = await handleBootVerify({
      settings: { serverUrl: 'https://sync.example.test' },
      verify: vi.fn(async () => {
        throw new Error('This sign-in link is invalid or has expired.')
      }),
      store,
      location,
      history,
    })

    expect(result).toEqual({ error: 'This sign-in link is invalid or has expired.' })
    expect(store).not.toHaveBeenCalled()
    expect((await getAccount()).token).toBeNull()
    expect(url.hash).toBe('')
  })

  it('does nothing without a verify fragment', async () => {
    const { location, history } = createNavigation('/#/sessions')
    const verify = vi.fn()
    const result = await handleBootVerify({ verify, location, history })

    expect(result).toBeNull()
    expect(verify).not.toHaveBeenCalled()
  })
})
