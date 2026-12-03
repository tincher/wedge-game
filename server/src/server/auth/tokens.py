"""Opaque bearer tokens: generation, hashing and session lookup.

The server never stores a token or a magic-link code, only its SHA-256 hash
(design decision 2 and 3). Tokens are 256-bit random values from
:func:`secrets.token_urlsafe`, so guessing one is infeasible and revocation is a
row update (sign-out) instead of a denylist.
"""

from __future__ import annotations

import hashlib
import secrets
from datetime import datetime, timedelta, timezone
from typing import Any

from server.db import Storage

# 32 random bytes = 256 bit, both for session tokens and magic-link codes.
TOKEN_BYTES = 32
# A magic link is valid for 15 minutes (design decision 3).
MAGIC_LINK_TTL = timedelta(minutes=15)


def now() -> datetime:
    """Current UTC time; the single clock source of the auth code."""

    return datetime.now(timezone.utc)


def isoformat(moment: datetime) -> str:
    """Timestamp format used in the database (same as :mod:`server.db`)."""

    return moment.isoformat()


def generate_token() -> str:
    """A fresh 256-bit URL-safe random token."""

    return secrets.token_urlsafe(TOKEN_BYTES)


def hash_token(token: str) -> str:
    """SHA-256 hex digest – the only form a token is ever stored in."""

    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def bearer_token(authorization: str | None) -> str | None:
    """Extract the token from ``Authorization: Bearer <token>``."""

    scheme, _, token = (authorization or "").partition(" ")
    if scheme.lower() != "bearer":
        return None
    token = token.strip()
    return token or None


def issue_session(
    store: Storage, user_id: str, *, ttl_days: int, issued_at: datetime | None = None
) -> tuple[str, str]:
    """Create a session for ``user_id``; returns ``(token, expires_at)``.

    Only the hash is persisted. The plain token is returned exactly once and
    never stored server-side.
    """

    created_at = issued_at or now()
    expires_at = created_at + timedelta(days=ttl_days)
    token = generate_token()
    store.create_auth_session(
        token_hash=hash_token(token),
        user_id=user_id,
        created_at=isoformat(created_at),
        expires_at=isoformat(expires_at),
    )
    return token, isoformat(expires_at)


def resolve_session(
    store: Storage, token: str, *, at: datetime | None = None
) -> dict[str, Any] | None:
    """Return the live session row for ``token`` or ``None``.

    ``None`` for an unknown token, a revoked token and an expired token; the
    caller cannot tell the cases apart.
    """

    row = store.get_auth_session(hash_token(token))
    if row is None or row.get("revoked_at") is not None:
        return None
    expires_at = _parse_timestamp(row.get("expires_at"))
    if expires_at is None or expires_at <= (at or now()):
        return None
    return row


def revoke_session(store: Storage, token: str, *, at: datetime | None = None) -> bool:
    """Revoke one session token; ``False`` when it was already gone."""

    return store.revoke_auth_session(
        hash_token(token), revoked_at=isoformat(at or now())
    )


def initiate_magic_link(
    store: Storage,
    *,
    email: str,
    base_url: str,
    at: datetime | None = None,
) -> str:
    """Create a single-use magic-link code and return the full link.

    The code itself is returned to the caller for the email only; the stored
    form is its hash. The link is ``<base_url>#verify=<code>`` as the app's hash
    router expects it.
    """

    created_at = at or now()
    code = generate_token()
    store.create_magic_link(
        code_hash=hash_token(code),
        email=email,
        created_at=isoformat(created_at),
        expires_at=isoformat(created_at + MAGIC_LINK_TTL),
    )
    return f"{base_url.rstrip('/')}#verify={code}"


def consume_magic_link_code(
    store: Storage, code: str, *, at: datetime | None = None
) -> dict[str, Any] | None:
    """Burn a magic-link code; ``None`` for unknown, used or expired codes."""

    if not code:
        return None
    return store.consume_magic_link(hash_token(code), now=isoformat(at or now()))


def _parse_timestamp(value: Any) -> datetime | None:
    if not isinstance(value, str) or not value:
        return None
    try:
        parsed = datetime.fromisoformat(value)
    except ValueError:
        return None
    return parsed if parsed.tzinfo else parsed.replace(tzinfo=timezone.utc)
