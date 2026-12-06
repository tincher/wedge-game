import { describe, it, expect, vi, afterEach } from 'vitest'
import {
  AuthError,
  decodeCreationOptions,
  decodeRequestOptions,
  discoverAuthMode,
  isPasskeySupported,
  probeAuthMode,
  registerPasskey,
  requestMagicLink,
  revokeSession,
  serializeAssertionCredential,
  serializeRegistrationCredential,
  signInWithPasskey,
  verifyMagicLink,
} from './authService.js'

const SERVER = 'https://sync.example.test'

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

function b64url(text) {
  return btoa(text).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function bufferOf(text) {
  return new TextEncoder().encode(text).buffer
}

const SESSION = {
  token: 'session-token',
  expiresAt: '2026-12-04T00:00:00Z',
  user: { id: 'user-1', email: 'a@example.com' },
}

const originalCredentials = Object.getOwnPropertyDescriptor(navigator, 'credentials')

afterEach(() => {
  vi.unstubAllGlobals()
  if (originalCredentials) {
    Object.defineProperty(navigator, 'credentials', originalCredentials)
  } else {
    delete navigator.credentials
  }
})

describe('mode discovery', () => {
  it('reads multi and single', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ authMode: 'multi' }))
      .mockResolvedValueOnce(jsonResponse({ authMode: 'single' }))
    vi.stubGlobal('fetch', fetchMock)

    expect(await discoverAuthMode(SERVER)).toBe('multi')
    expect(await discoverAuthMode(SERVER)).toBe('single')
    expect(fetchMock.mock.calls[0][0]).toBe(`${SERVER}/api/auth/mode`)
  })

  it('falls back to single for an older server or an unknown body', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ detail: 'Not Found' }, 404))
      .mockResolvedValueOnce(jsonResponse({ authMode: 'something' }))
      .mockRejectedValueOnce(new TypeError('offline'))
    vi.stubGlobal('fetch', fetchMock)

    expect(await discoverAuthMode(SERVER)).toBe('single')
    expect(await discoverAuthMode(SERVER)).toBe('single')
    expect(await discoverAuthMode(SERVER)).toBe('single')
    expect(await discoverAuthMode('')).toBe('single')
  })

  it('probes without a secret and reports "no answer" as null', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ authMode: 'multi' }))
      .mockResolvedValueOnce(jsonResponse({ authMode: 'single' }))
      .mockResolvedValueOnce(jsonResponse({ detail: 'Not Found' }, 404))
      .mockResolvedValueOnce(jsonResponse({ authMode: 'something' }))
      .mockRejectedValueOnce(new TypeError('offline'))
    vi.stubGlobal('fetch', fetchMock)

    expect(await probeAuthMode(SERVER)).toBe('multi')
    expect(await probeAuthMode(SERVER)).toBe('single')
    expect(await probeAuthMode(SERVER)).toBeNull()
    expect(await probeAuthMode(SERVER)).toBeNull()
    expect(await probeAuthMode(SERVER)).toBeNull()
    expect(await probeAuthMode('')).toBeNull()

    // Mode discovery needs no credential: the endpoint is public and is read
    // with a plain GET, never with an Authorization header.
    const [url, options] = fetchMock.mock.calls[0]
    expect(url).toBe(`${SERVER}/api/auth/mode`)
    expect(options?.headers?.Authorization).toBeUndefined()
  })
})

describe('magic link', () => {
  it('posts the email and accepts the identical 202', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ status: 'accepted' }, 202))
    vi.stubGlobal('fetch', fetchMock)

    expect(await requestMagicLink({ serverUrl: SERVER, email: 'a@example.com' })).toBe(true)
    const [url, options] = fetchMock.mock.calls[0]
    expect(url).toBe(`${SERVER}/api/auth/magic-link`)
    expect(options.method).toBe('POST')
    expect(JSON.parse(options.body)).toEqual({ email: 'a@example.com' })
  })

  it('surfaces the server detail of a rejected request', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(jsonResponse({ detail: 'Enter a valid email address.' }, 400))
    )

    await expect(requestMagicLink({ serverUrl: SERVER, email: 'nope' })).rejects.toMatchObject({
      message: 'Enter a valid email address.',
      status: 400,
    })
  })

  it('exchanges the code for a session', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(SESSION))
    vi.stubGlobal('fetch', fetchMock)

    expect(await verifyMagicLink({ serverUrl: SERVER, code: 'code-1' })).toEqual(SESSION)
    const [url, options] = fetchMock.mock.calls[0]
    expect(url).toBe(`${SERVER}/api/auth/verify`)
    expect(JSON.parse(options.body)).toEqual({ code: 'code-1' })
  })

  it('shows the identical English detail for an invalid code', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse({ detail: 'This sign-in link is invalid or has expired.' }, 401)
      )
    )

    const error = await verifyMagicLink({ serverUrl: SERVER, code: 'used' }).catch((e) => e)
    expect(error).toBeInstanceOf(AuthError)
    expect(error.message).toBe('This sign-in link is invalid or has expired.')
    expect(error.status).toBe(401)
  })

  it('rejects a success response without a token', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({ user: { email: 'a@b.c' } })))
    await expect(verifyMagicLink({ serverUrl: SERVER, code: 'code' })).rejects.toThrow(
      'Sign-in failed'
    )
  })
})

describe('sign-out', () => {
  it('revokes the session with the bearer token', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }))
    vi.stubGlobal('fetch', fetchMock)

    expect(await revokeSession({ serverUrl: SERVER, token: 'session-token' })).toBe(true)
    const [url, options] = fetchMock.mock.calls[0]
    expect(url).toBe(`${SERVER}/api/auth/logout`)
    expect(options.headers.Authorization).toBe('Bearer session-token')
  })

  it('surfaces a failed revocation', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(jsonResponse({ detail: 'The session is invalid.' }, 401))
    )

    await expect(revokeSession({ serverUrl: SERVER, token: 'gone' })).rejects.toMatchObject({
      message: 'The session is invalid.',
      status: 401,
    })
  })
})

describe('WebAuthn encoding', () => {
  it('decodes the server challenge and credential ids to ArrayBuffers', () => {
    const creation = decodeCreationOptions({
      challenge: b64url('challenge'),
      user: { id: b64url('user-1'), name: 'a@example.com' },
      excludeCredentials: [{ type: 'public-key', id: b64url('cred-1') }],
    })
    expect(creation.challenge).toBeInstanceOf(ArrayBuffer)
    expect(new TextDecoder().decode(creation.challenge)).toBe('challenge')
    expect(new TextDecoder().decode(creation.user.id)).toBe('user-1')
    expect(new TextDecoder().decode(creation.excludeCredentials[0].id)).toBe('cred-1')

    const request = decodeRequestOptions({
      challenge: b64url('challenge-2'),
      allowCredentials: [{ type: 'public-key', id: b64url('cred-2') }],
    })
    expect(new TextDecoder().decode(request.challenge)).toBe('challenge-2')
    expect(new TextDecoder().decode(request.allowCredentials[0].id)).toBe('cred-2')
  })

  it('serializes an assertion result as base64url JSON', () => {
    const credential = serializeAssertionCredential({
      id: b64url('cred-1'),
      rawId: bufferOf('cred-1'),
      type: 'public-key',
      response: {
        clientDataJSON: bufferOf('client-data'),
        authenticatorData: bufferOf('auth-data'),
        signature: bufferOf('signature'),
        userHandle: null,
      },
      getClientExtensionResults: () => ({}),
    })

    expect(credential).toEqual({
      id: b64url('cred-1'),
      rawId: b64url('cred-1'),
      type: 'public-key',
      response: {
        clientDataJSON: b64url('client-data'),
        authenticatorData: b64url('auth-data'),
        signature: b64url('signature'),
        userHandle: null,
      },
      clientExtensionResults: {},
    })
  })

  it('serializes a registration result with its transports', () => {
    const credential = serializeRegistrationCredential({
      rawId: bufferOf('cred-2'),
      type: 'public-key',
      response: {
        clientDataJSON: bufferOf('client-data'),
        attestationObject: bufferOf('attestation'),
        getTransports: () => ['internal'],
      },
    })

    expect(credential.id).toBe(b64url('cred-2'))
    expect(credential.response.attestationObject).toBe(b64url('attestation'))
    expect(credential.response.transports).toEqual(['internal'])
  })
})

describe('passkeys', () => {
  it('detects browser support', () => {
    expect(isPasskeySupported()).toBe(false)
    Object.defineProperty(navigator, 'credentials', {
      value: { create: () => {}, get: () => {} },
      configurable: true,
    })
    vi.stubGlobal('PublicKeyCredential', class {})
    expect(isPasskeySupported()).toBe(true)
  })

  it('signs in with the passkey ceremony and posts the base64url credential', async () => {
    Object.defineProperty(navigator, 'credentials', {
      value: {
        create: vi.fn(),
        get: vi.fn(async (options) => {
          // The app hands the browser real ArrayBuffers, not JSON strings.
          expect(options.publicKey.challenge).toBeInstanceOf(ArrayBuffer)
          return {
            id: b64url('cred-1'),
            rawId: bufferOf('cred-1'),
            type: 'public-key',
            response: {
              clientDataJSON: bufferOf('client-data'),
              authenticatorData: bufferOf('auth-data'),
              signature: bufferOf('signature'),
              userHandle: bufferOf('user-1'),
            },
          }
        }),
      },
      configurable: true,
    })
    vi.stubGlobal('PublicKeyCredential', class {})

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({
          ceremonyId: 'ceremony-1',
          publicKey: {
            challenge: b64url('challenge'),
            allowCredentials: [{ type: 'public-key', id: b64url('cred-1') }],
          },
        })
      )
      .mockResolvedValueOnce(jsonResponse(SESSION))
    vi.stubGlobal('fetch', fetchMock)

    const session = await signInWithPasskey({ serverUrl: SERVER, email: 'a@example.com' })
    expect(session).toEqual(SESSION)

    const [optionsUrl, optionsCall] = fetchMock.mock.calls[0]
    expect(optionsUrl).toBe(`${SERVER}/api/auth/passkey/assert/options`)
    expect(JSON.parse(optionsCall.body)).toEqual({ email: 'a@example.com' })

    const [verifyUrl, verifyCall] = fetchMock.mock.calls[1]
    expect(verifyUrl).toBe(`${SERVER}/api/auth/passkey/assert/verify`)
    const body = JSON.parse(verifyCall.body)
    expect(body.ceremonyId).toBe('ceremony-1')
    expect(body.credential.response.signature).toBe(b64url('signature'))
    expect(body.credential.rawId).toBe(b64url('cred-1'))
  })

  it('registers a passkey for the signed-in account', async () => {
    Object.defineProperty(navigator, 'credentials', {
      value: {
        get: vi.fn(),
        create: vi.fn(async () => ({
          id: b64url('cred-2'),
          rawId: bufferOf('cred-2'),
          type: 'public-key',
          response: {
            clientDataJSON: bufferOf('client-data'),
            attestationObject: bufferOf('attestation'),
          },
        })),
      },
      configurable: true,
    })
    vi.stubGlobal('PublicKeyCredential', class {})

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({
          ceremonyId: 'ceremony-2',
          publicKey: { challenge: b64url('challenge'), user: { id: b64url('user-1') } },
        })
      )
      .mockResolvedValueOnce(jsonResponse({ status: 'registered' }, 201))
    vi.stubGlobal('fetch', fetchMock)

    expect(await registerPasskey({ serverUrl: SERVER, token: 'session-token' })).toBe(true)
    const [optionsUrl, optionsCall] = fetchMock.mock.calls[0]
    expect(optionsUrl).toBe(`${SERVER}/api/auth/passkey/register/options`)
    expect(optionsCall.headers.Authorization).toBe('Bearer session-token')
    const [verifyUrl, verifyCall] = fetchMock.mock.calls[1]
    expect(verifyUrl).toBe(`${SERVER}/api/auth/passkey/register/verify`)
    expect(JSON.parse(verifyCall.body).credential.response.attestationObject).toBe(
      b64url('attestation')
    )
  })

  it('reports a cancelled ceremony as an English error', async () => {
    Object.defineProperty(navigator, 'credentials', {
      value: {
        create: vi.fn(),
        get: vi.fn(async () => {
          throw new DOMException('cancelled', 'NotAllowedError')
        }),
      },
      configurable: true,
    })
    vi.stubGlobal('PublicKeyCredential', class {})
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(jsonResponse({ ceremonyId: 'c', publicKey: { challenge: 'YQ' } }))
    )

    await expect(signInWithPasskey({ serverUrl: SERVER, email: '' })).rejects.toMatchObject({
      message: 'Passkey sign-in failed.',
    })
  })
})
