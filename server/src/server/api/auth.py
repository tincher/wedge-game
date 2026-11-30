"""Shared-secret check for the sync endpoints.

Fail closed: if no ``WEDGE_SYNC_SECRET`` is configured on the server, every
sync is rejected. The health endpoint stays open. Development and production
use different secrets, set via ``.env.local`` (dev) or plain environment
variables (container).
"""

from __future__ import annotations

import hmac

from fastapi import Header, HTTPException, status

from server.env import ENV


def get_sync_secret() -> str | None:
    """Return the configured shared secret (``None`` when unset/empty)."""

    secret = ENV.WEDGE_SYNC_SECRET
    return secret or None


def require_sync_secret(authorization: str | None = Header(default=None)) -> None:
    """Validate ``Authorization: Bearer <secret>`` against the configured secret."""

    configured = get_sync_secret()
    if not configured:
        raise _unauthorized(
            "Sync ist auf diesem Server nicht konfiguriert (WEDGE_SYNC_SECRET fehlt)."
        )

    scheme, _, token = (authorization or "").partition(" ")
    if scheme.lower() != "bearer" or not token:
        raise _unauthorized("Sync nicht autorisiert: Bearer-Secret fehlt.")

    if not hmac.compare_digest(token.encode("utf-8"), configured.encode("utf-8")):
        raise _unauthorized("Sync nicht autorisiert: Secret ist falsch.")


def _unauthorized(detail: str) -> HTTPException:
    """Build a 401 response that advertises the Bearer scheme."""

    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail=detail,
        headers={"WWW-Authenticate": "Bearer"},
    )
