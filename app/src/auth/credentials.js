/**
 * Credentials for the data endpoints, derived from the stored settings and the
 * account. `single` sends the shared secret (unchanged); `multi` sends the
 * account's session token, never the shared secret.
 */

/**
 * @param {{ authMode?: string, syncSecret?: string } | null} settings
 * @param {{ token?: string | null } | null} account
 * @returns {{ mode: 'single'|'multi', secret: string, token: string | null }}
 */
export function authCredentials(settings, account) {
  return {
    mode: settings?.authMode === 'multi' ? 'multi' : 'single',
    secret: settings?.syncSecret ?? '',
    token: account?.token ?? null,
  }
}
