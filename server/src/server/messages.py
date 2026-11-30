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
}


def msg(key: str, **params: object) -> str:
    """Look up ``key`` and fill its ``{name}`` placeholders.

    The text is English for every request; ``params`` fill placeholders such as
    the session ID, which stays visible and is never translated.
    """

    template = MESSAGES[key]
    return template.format(**params) if params else template
