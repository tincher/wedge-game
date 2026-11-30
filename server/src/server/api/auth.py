"""Shared-secret check for the sync endpoints.

Fail closed: if no ``WEDGE_SYNC_SECRET`` is configured on the server, every
sync is rejected. The health endpoint stays open. Development and production
use different secrets, set via ``.env.local`` (dev) or plain environment
variables (container).

The 401 messages are English regardless of the request; status code and
``WWW-Authenticate`` header stay identical for all requests.
"""

from __future__ import annotations

import hmac

from fastapi import Header, HTTPException, status

from server.env import ENV
from server.messages import msg


def get_sync_secret() -> str | None:
    """Return the configured shared secret (``None`` when unset/empty)."""

    secret = ENV.WEDGE_SYNC_SECRET
    return secret or None


def require_sync_secret(authorization: str | None = Header(default=None)) -> None:
    """Validate ``Authorization: Bearer <secret>`` against the configured secret.

    Every rejection is the same English message regardless of ``Accept-Language``.
    """

    configured = get_sync_secret()
    if not configured:
        raise _unauthorized(msg("sync_not_configured"))

    scheme, _, token = (authorization or '').partition(' ')
    if scheme.lower() != 'bearer' or not token:
        raise _unauthorized(msg("sync_missing_secret"))

    if not hmac.compare_digest(token.encode('utf-8'), configured.encode('utf-8')):
        raise _unauthorized(msg("sync_wrong_secret"))


def _unauthorized(detail: str) -> HTTPException:
    """Build a 401 response that advertises the Bearer scheme."""

    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail=detail,
        headers={"WWW-Authenticate": "Bearer"},
    )
