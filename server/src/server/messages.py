"""Catalog of user-visible API error messages (English only).

Error and diagnostic messages are English in every UI language; the server
therefore performs no language negotiation. An ``Accept-Language`` header is
not evaluated, and there is no default and no translation.

The catalog contains static message texts only. Payload data (ACK structure,
CSV) is never translated; the session ID in the export 404 is a parameter and
stays unchanged. Status codes, response headers and the response structure are
language-independent.
"""

from __future__ import annotations

MESSAGES: dict[str, str] = {
    "sync_not_configured": "Sync is not configured on this server (WEDGE_SYNC_SECRET is missing).",
    "sync_missing_secret": "Sync not authorized: Bearer secret is missing.",
    "sync_wrong_secret": "Sync not authorized: the secret is wrong.",
    "session_not_found": "Session {session} not found.",
    # --- training-pipeline: model download ----------------------------------
    "model_not_found": "No model is registered for club {club}.",
    # --- multi-user-identity: data endpoints and sessions -------------------
    "auth_token_missing": "Not authorized: a session token is required.",
    "auth_token_invalid": "Not authorized: the session token is invalid or expired.",
    # --- multi-user-identity: configuration ---------------------------------
    "auth_config_incomplete": "Multi-user authentication is not configured: missing {variables}.",
    # --- multi-user-identity: magic link ------------------------------------
    "auth_mode_not_multi": "Accounts are not available: this server runs in single-user mode.",
    "auth_email_invalid": "A valid email address is required.",
    "auth_link_invalid": "This sign-in link is invalid or has expired.",
    "auth_rate_limited": "Too many sign-in attempts. Try again later.",
    "auth_smtp_not_configured": "Sign-in links cannot be sent: email delivery is not configured.",
    "auth_magic_link_failed": "The sign-in link could not be sent. Try again later.",
    # --- multi-user-identity: passkeys --------------------------------------
    "auth_passkey_registration_failed": "Passkey registration failed.",
    "auth_passkey_invalid": "Passkey sign-in failed.",
    "auth_passkey_ceremony_invalid": "The passkey ceremony is invalid or has expired.",
}


def msg(key: str, **params: object) -> str:
    """Look up ``key`` and fill its ``{name}`` placeholders.

    The text is English for every request; ``params`` fill placeholders such as
    the session ID, which stays visible and is never translated.
    """

    template = MESSAGES[key]
    return template.format(**params) if params else template
