"""Resolved authentication configuration (``multi-user-identity``).

The configuration surface itself is ``.env.schema``; this module only reads the
typed values from the generated :mod:`server.env` module, chooses the mode and
checks that ``multi`` has everything it needs. ``single`` is the fallback for a
missing or empty mode, so a server configured as before keeps running unchanged.

In ``multi`` mode a missing value is fatal: without a relying party, a
WebAuthn origin or a usable SMTP relay nobody could sign in or recover a lost
passkey device, so :func:`validate_auth_settings` aborts startup and names every
missing variable. ``WEDGE_AUTH_MAGIC_LINK_URL`` is optional: without it the
sign-in email carries only the typeable code.
"""

from __future__ import annotations

import re
from collections.abc import Mapping
from dataclasses import dataclass, replace
from typing import Any, Literal

from server.env import ENV
from server.messages import msg

AuthMode = Literal["single", "multi"]

AUTH_MODES: tuple[AuthMode, ...] = ("single", "multi")
DEFAULT_MODE: AuthMode = "single"
DEFAULT_VERIFY_RATE_LIMIT = 10
DEFAULT_TOKEN_TTL_DAYS = 30
DEFAULT_SMTP_PORT = 587
TRYCLOUDFLARE_SUFFIX = ".trycloudflare.com"
# One DNS label: 1-63 characters, alphanumerics with inner hyphens only.
_TUNNEL_LABEL = re.compile(r"^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$")


class AuthConfigError(RuntimeError):
    """The authentication configuration cannot serve the requested mode."""


@dataclass(frozen=True)
class SmtpSettings:
    """SMTP relay for magic-link delivery."""

    host: str
    sender: str
    port: int = DEFAULT_SMTP_PORT
    username: str | None = None
    password: str | None = None


@dataclass(frozen=True)
class AuthSettings:
    """Everything the auth code needs, resolved once at startup."""

    mode: AuthMode = DEFAULT_MODE
    rp_id: str | None = None
    origin: str | None = None
    magic_link_url: str | None = None
    verify_rate_limit: int = DEFAULT_VERIFY_RATE_LIMIT
    token_ttl_days: int = DEFAULT_TOKEN_TTL_DAYS
    allow_registration: bool = True
    legacy_user_email: str | None = None
    smtp: SmtpSettings | None = None

    @property
    def is_multi(self) -> bool:
        return self.mode == "multi"


def load_auth_settings(
    values: Mapping[str, Any] | object | None = None,
) -> AuthSettings:
    """Read the auth settings from resolved configuration.

    ``values`` defaults to the generated env module; tests pass a plain mapping
    to describe a configuration without touching the process environment.
    """

    source = ENV if values is None else values
    smtp = _smtp_settings(source)
    return AuthSettings(
        mode=_mode(_get(source, "WEDGE_AUTH_MODE")),
        rp_id=_text(_get(source, "WEDGE_AUTH_RP_ID")),
        origin=_text(_get(source, "WEDGE_AUTH_ORIGIN")),
        magic_link_url=_text(_get(source, "WEDGE_AUTH_MAGIC_LINK_URL")),
        verify_rate_limit=_int(
            _get(source, "WEDGE_AUTH_VERIFY_RATE_LIMIT"), DEFAULT_VERIFY_RATE_LIMIT
        ),
        token_ttl_days=_int(
            _get(source, "WEDGE_AUTH_TOKEN_TTL"), DEFAULT_TOKEN_TTL_DAYS
        ),
        allow_registration=_bool(
            _get(source, "WEDGE_AUTH_ALLOW_REGISTRATION"), default=True
        ),
        legacy_user_email=_email(_get(source, "WEDGE_AUTH_LEGACY_USER_EMAIL")),
        smtp=smtp,
    )


def validate_auth_settings(settings: AuthSettings) -> None:
    """Fail closed when ``multi`` mode lacks a value it needs to sign users in."""

    if not settings.is_multi:
        return

    missing: list[str] = []
    if not settings.rp_id:
        missing.append("WEDGE_AUTH_RP_ID")
    if not settings.origin:
        missing.append("WEDGE_AUTH_ORIGIN")
    if settings.smtp is None:
        missing.extend(("WEDGE_SMTP_HOST", "WEDGE_SMTP_FROM"))
    else:
        if not settings.smtp.sender:
            missing.append("WEDGE_SMTP_FROM")
        # Username and password belong together: a relay either authenticates
        # with both or runs without authentication.
        if settings.smtp.username and not settings.smtp.password:
            missing.append("WEDGE_SMTP_PASSWORD")
        if settings.smtp.password and not settings.smtp.username:
            missing.append("WEDGE_SMTP_USERNAME")

    if missing:
        raise AuthConfigError(
            msg("auth_config_incomplete", variables=", ".join(_unique(missing)))
        )


def effective_auth_settings(settings: AuthSettings, host: str | None) -> AuthSettings:
    """Derive per-request auth URLs/identity for a Cloudflare Quick Tunnel host.

    Only in ``multi`` mode and only for a strict single-label
    ``<label>.trycloudflare.com`` Host header does the hostname override the
    configured relying-party id, origin and magic-link base. Every other host
    (including ``trycloudflare.com`` itself, nested labels and suffix lookalikes)
    returns ``settings`` unchanged, as do all other fields even for a match.
    """

    if not settings.is_multi:
        return settings
    hostname = _trycloudflare_host(host)
    if hostname is None:
        return settings
    base = f"https://{hostname}"
    return replace(
        settings,
        rp_id=hostname,
        origin=base,
        magic_link_url=base,
    )


def _trycloudflare_host(host: str | None) -> str | None:
    if host is None:
        return None
    candidate = host.strip().lower()
    if not candidate.endswith(TRYCLOUDFLARE_SUFFIX):
        return None
    label = candidate[: -len(TRYCLOUDFLARE_SUFFIX)]
    if not _TUNNEL_LABEL.fullmatch(label):
        return None
    return candidate


def normalize_email(address: str | None) -> str | None:
    """Return the canonical form used as the account key, or ``None``.

    Accounts are keyed by a trimmed, lower-cased address; anything without an
    ``@`` and a dot-free local part is rejected. Deliberately no RFC parser: the
    address only has to round-trip through the magic-link email.
    """

    if address is None:
        return None
    candidate = address.strip().lower()
    if not candidate or "@" not in candidate:
        return None
    local, _, domain = candidate.partition("@")
    if not local or "." not in domain or domain.startswith(".") or domain.endswith("."):
        return None
    return candidate


# --- Reading values out of the generated module or a mapping ---------------


def _get(source: Mapping[str, Any] | object, key: str) -> Any:
    if isinstance(source, Mapping):
        return source.get(key)
    return getattr(source, key, None)


def _mode(raw: Any) -> AuthMode:
    """Missing, empty or unknown modes fall back to ``single`` (fail safe)."""

    candidate = str(raw).strip().lower() if raw is not None else ""
    return candidate if candidate in AUTH_MODES else DEFAULT_MODE


def _text(raw: Any) -> str | None:
    if raw is None:
        return None
    text = str(raw).strip()
    return text or None


def _email(raw: Any) -> str | None:
    return normalize_email(_text(raw))


def _int(raw: Any, default: int) -> int:
    try:
        value = int(raw)
    except (TypeError, ValueError):
        return default
    return value if value > 0 else default


def _bool(raw: Any, *, default: bool) -> bool:
    if raw is None:
        return default
    if isinstance(raw, bool):
        return raw
    candidate = str(raw).strip().lower()
    if candidate in {"1", "true", "yes", "on"}:
        return True
    if candidate in {"0", "false", "no", "off"}:
        return False
    return default


def _smtp_settings(source: Mapping[str, Any] | object) -> SmtpSettings | None:
    host = _text(_get(source, "WEDGE_SMTP_HOST"))
    if host is None:
        # A from address alone cannot deliver anything; no relay, no settings.
        return None
    return SmtpSettings(
        host=host,
        sender=_text(_get(source, "WEDGE_SMTP_FROM")) or "",
        port=_int(_get(source, "WEDGE_SMTP_PORT"), DEFAULT_SMTP_PORT),
        username=_text(_get(source, "WEDGE_SMTP_USERNAME")),
        password=_text(_get(source, "WEDGE_SMTP_PASSWORD")),
    )


def _unique(items: list[str]) -> list[str]:
    seen: list[str] = []
    for item in items:
        if item not in seen:
            seen.append(item)
    return seen
