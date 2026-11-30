"""Shared-Secret-Prüfung für den Sync-Endpunkt.

Fail closed: Ist serverseitig kein ``WEDGE_SYNC_SECRET`` konfiguriert, wird
jeder Sync abgelehnt. Der Health-Endpunkt bleibt offen. Dev und Prod nutzen
unterschiedliche Secrets; gesetzt werden sie über ``.env.local`` (Dev) bzw.
plain Umgebungsvariablen (Container).
"""

from __future__ import annotations

import hmac

from fastapi import Header, HTTPException, status

from server.env import ENV
from server.messages import msg, resolve_lang


def get_sync_secret() -> str | None:
    """Return the configured shared secret (``None`` when unset/empty)."""
    secret = ENV.WEDGE_SYNC_SECRET
    return secret or None


def require_sync_secret(
    authorization: str | None = Header(default=None),
    accept_language: str | None = Header(default=None),
) -> None:
    """Validate ``Authorization: Bearer <secret>`` against the configured secret.

    The 401 message follows ``Accept-Language``; the status code and the
    ``WWW-Authenticate`` header are language-independent.
    """

    lang = resolve_lang(accept_language)

    configured = get_sync_secret()
    if not configured:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=msg("sync_not_configured", lang),
            headers={"WWW-Authenticate": "Bearer"},
        )

    scheme, _, token = (authorization or "").partition(" ")
    if scheme.lower() != "bearer" or not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=msg("sync_missing_secret", lang),
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not hmac.compare_digest(token.encode("utf-8"), configured.encode("utf-8")):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=msg("sync_wrong_secret", lang),
            headers={"WWW-Authenticate": "Bearer"},
        )
