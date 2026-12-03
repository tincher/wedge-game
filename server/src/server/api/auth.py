"""Resolve the authenticated user for the data endpoints.

One code path for both auth modes (design decision 1):

- ``single``: the bearer token must equal ``WEDGE_SYNC_SECRET`` (constant-time,
  as before) and resolves to the implicit user. Fail closed: without a configured
  secret every request is rejected.
- ``multi``: the bearer token is an opaque session token; its SHA-256 hash is
  looked up in ``auth_sessions`` (unexpired, not revoked) and resolves to that
  user. The old shared secret no longer works.

Every rejection is English and identical for all requests, with the same status
code and ``WWW-Authenticate`` header, so the response does not reveal why it was
rejected. ``/api/health`` stays open.
"""

from __future__ import annotations

import hmac
from dataclasses import dataclass

from fastapi import Header, HTTPException, Request, status

from server.auth.config import AuthSettings
from server.auth.tokens import bearer_token, resolve_session
from server.db import IMPLICIT_USER_EMAIL, IMPLICIT_USER_ID, Storage
from server.env import ENV
from server.messages import msg


@dataclass(frozen=True)
class AuthenticatedUser:
    """The user a request is answered for."""

    user_id: str
    email: str | None
    mode: str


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

    scheme, _, token = (authorization or "").partition(" ")
    if scheme.lower() != "bearer" or not token:
        raise _unauthorized(msg("sync_missing_secret"))

    if not hmac.compare_digest(token.encode("utf-8"), configured.encode("utf-8")):
        raise _unauthorized(msg("sync_wrong_secret"))


def require_user(
    request: Request, authorization: str | None = Header(default=None)
) -> AuthenticatedUser:
    """FastAPI dependency: the user every data request is scoped to."""

    settings: AuthSettings = request.app.state.auth_settings
    if settings.is_multi:
        return _multi_mode_user(request, authorization)
    return _single_mode_user(authorization)


def _single_mode_user(authorization: str | None) -> AuthenticatedUser:
    require_sync_secret(authorization)
    return AuthenticatedUser(
        user_id=IMPLICIT_USER_ID, email=IMPLICIT_USER_EMAIL, mode="single"
    )


def _multi_mode_user(
    request: Request, authorization: str | None
) -> AuthenticatedUser:
    token = bearer_token(authorization)
    if token is None:
        raise _unauthorized(msg("auth_token_missing"))

    store: Storage = request.app.state.storage
    session = resolve_session(store, token)
    if session is None:
        raise _unauthorized(msg("auth_token_invalid"))

    user = store.get_user(session["user_id"])
    if user is None:
        # A session whose account vanished must not authorize anything.
        raise _unauthorized(msg("auth_token_invalid"))

    return AuthenticatedUser(user_id=user["id"], email=user["email"], mode="multi")


def unauthorized(detail: str) -> HTTPException:
    """Build a 401 that advertises the Bearer scheme (shared by the auth routes)."""

    return _unauthorized(detail)


def _unauthorized(detail: str) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail=detail,
        headers={"WWW-Authenticate": "Bearer"},
    )
