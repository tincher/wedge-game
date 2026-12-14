"""Opaque bearer tokens: generation, hashing and session lookup.

The server never stores a token or a sign-in code, only its SHA-256 hash
(design decision 2 and 3). Session tokens are 256-bit random values from
:func:`secrets.token_urlsafe`, so guessing one is infeasible and revocation is a
row update (sign-out) instead of a denylist. Sign-in codes are 8 characters
from a 32-character unambiguous alphabet (~40 bits) so they can be typed from
the email; the per-IP verify rate limit is the guessing defence.
"""

from __future__ import annotations

import hashlib
import secrets
from datetime import datetime, timedelta, timezone
from typing import Any

from server.db import Storage

# 32 random bytes = 256 bit for session tokens.
TOKEN_BYTES = 32
# A sign-in code is valid for 15 minutes (design decision 3).
MAGIC_LINK_TTL = timedelta(minutes=15)

# Crockford Base32 alphabet: 0-9 and A-Z without the visually confusable
# I, L, O and U (32 characters, 8 characters = 40 bits of entropy).
CODE_ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"
CODE_LENGTH = 8
CODE_GROUP_SIZE = 4


def now() -> datetime:
    """Current UTC time; the single clock source of the auth code."""

    return datetime.now(timezone.utc)


def isoformat(moment: datetime) -> str:
    """Timestamp format used in the database (same as :mod:`server.db`)."""

    return moment.isoformat()


def generate_token() -> str:
    """A fresh 256-bit URL-safe random token."""

    return secrets.token_urlsafe(TOKEN_BYTES)


def generate_sign_in_code() -> str:
    """A fresh 8-character Crockford Base32 sign-in code."""

    return "".join(secrets.choice(CODE_ALPHABET) for _ in range(CODE_LENGTH))


def format_sign_in_code(code: str) -> str:
    """Display form of a sign-in code, grouped as ``XXXX-XXXX``."""

    groups = [
        code[index : index + CODE_GROUP_SIZE]
        for index in range(0, len(code), CODE_GROUP_SIZE)
    ]
    return "-".join(groups)


def normalize_sign_in_code(code: str) -> str:
    """Canonical form used for hashing: uppercase, no hyphens or whitespace.

    Typed input such as ``k7mq-2xpd`` or ``K7MQ 2XPD`` therefore hashes the
    same as the generated ``K7MQ2XPD``.
    """

    return "".join(code.split()).replace("-", "").upper()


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
    base_url: str | None = None,
    at: datetime | None = None,
) -> tuple[str, str | None]:
    """Create a single-use sign-in code and return ``(code, link)``.

    A new request invalidates every outstanding unused code for the same
    address (newest-code-wins). The code itself is returned to the caller for
    the email only; the stored form is its SHA-256 hash. When ``base_url`` is
    set the optional convenience link is ``<base_url>#verify=<code>`` as the
    app's hash router expects it, otherwise ``link`` is ``None``.
    """

    created_at = at or now()
    code = generate_sign_in_code()
    store.delete_open_magic_links(email)
    store.create_magic_link(
        code_hash=hash_token(code),
        email=email,
        created_at=isoformat(created_at),
        expires_at=isoformat(created_at + MAGIC_LINK_TTL),
    )
    link = (
        f"{base_url.rstrip('/')}#verify={code}" if base_url and base_url.strip() else None
    )
    return code, link


def consume_magic_link_code(
    store: Storage, code: str, *, at: datetime | None = None
) -> dict[str, Any] | None:
    """Burn a sign-in code; ``None`` for unknown, used, invalidated or expired.

    The submitted value is normalized (uppercase, separators stripped) before
    hashing so typed input matches. Legacy 64-character codes in flight before
    the switch are still looked up in their original form when the normalized
    hash does not match.
    """

    if not code:
        return None
    timestamp = isoformat(at or now())
    candidates: list[str] = []
    normalized = normalize_sign_in_code(code)
    if normalized:
        candidates.append(normalized)
    stripped = code.strip()
    if stripped and stripped not in candidates:
        candidates.append(stripped)
    for candidate in candidates:
        row = store.consume_magic_link(hash_token(candidate), now=timestamp)
        if row is not None:
            return row
    return None


def _parse_timestamp(value: Any) -> datetime | None:
    if not isinstance(value, str) or not value:
        return None
    try:
        parsed = datetime.fromisoformat(value)
    except ValueError:
        return None
    return parsed if parsed.tzinfo else parsed.replace(tzinfo=timezone.utc)
