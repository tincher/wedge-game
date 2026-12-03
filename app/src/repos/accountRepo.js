/**
 * Account store: the multi-user session of this device (at most one account).
 *
 * The record holds the opaque server session token, the account email and a
 * `signedIn` flag. It lives in its own IndexedDB store, never in the settings
 * record: the token is a credential and the settings record (and its
 * sessionStorage draft mirror) is read by the settings UI and uploaded with a
 * sync batch.
 */

import { getDB } from '../db/database.js'

const ACCOUNT_ID = 'global'

/** The signed-out account record (no token, no email). */
export function emptyAccount() {
  return {
    id: ACCOUNT_ID,
    token: null,
    email: null,
    userId: null,
    expiresAt: null,
    signedIn: false,
  }
}

/** Whether `account` holds a session token. */
export function isSignedIn(account) {
  return Boolean(account?.token)
}

/** The stored account, or the signed-out default. */
export async function getAccount() {
  const db = await getDB()
  const stored = await db.get('account', ACCOUNT_ID)
  if (!stored) return emptyAccount()
  return {
    ...emptyAccount(),
    ...stored,
    id: ACCOUNT_ID,
    // The flag is derived from the token: a record written by an older build
    // without it must still count as signed in.
    signedIn: Boolean(stored.token),
  }
}

/**
 * Stores the session returned by a sign-in (magic link or passkey).
 *
 * @param {{token: string, expiresAt?: string|null, user?: {id?: string, email?: string}}} session
 * @returns {Promise<object>} the stored account record
 */
export async function saveSession(session) {
  if (!session?.token) throw new Error('saveSession needs a session token')
  const account = {
    id: ACCOUNT_ID,
    token: session.token,
    email: session.user?.email ?? null,
    userId: session.user?.id ?? null,
    expiresAt: session.expiresAt ?? null,
    signedIn: true,
  }
  const db = await getDB()
  await db.put('account', account)
  return account
}

/** Drops the stored session (sign-out); the training data is cleared separately. */
export async function clearAccount() {
  const db = await getDB()
  await db.delete('account', ACCOUNT_ID)
  return emptyAccount()
}
