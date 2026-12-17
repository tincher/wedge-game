"""Controller identity published in the in-app privacy notice (runtime config).

The repository is public and self-hosters run their own instances, so the
identity is never committed and never baked into an image. The server reads the
``WEDGE_LEGAL_*`` variables from its runtime environment and exposes them
unauthenticated at ``GET /api/legal-config``. The app loads that endpoint at
boot and caches the values locally for offline use (see
``app/src/legalConfig.js``).

In the Docker deployment the values arrive through the server's existing
``env_file: .env`` (plain mode) or the mounted ``.env.local`` (varlock
override); the startup guard in ``server/entrypoint.sh`` refuses to start with
missing or malformed values unless ``WEDGE_ALLOW_LEGAL_PLACEHOLDERS=1`` is set
deliberately. Missing values resolve to empty strings so development and tests
fall back to the localized placeholders in the app catalogs.
"""

from __future__ import annotations

from collections.abc import Mapping
from typing import Any

from server.env import ENV

# JSON field name -> environment variable.
LEGAL_FIELDS: tuple[tuple[str, str], ...] = (
    ("name", "WEDGE_LEGAL_NAME"),
    ("street", "WEDGE_LEGAL_STREET"),
    ("postalCode", "WEDGE_LEGAL_POSTAL_CODE"),
    ("city", "WEDGE_LEGAL_CITY"),
    ("country", "WEDGE_LEGAL_COUNTRY"),
    ("email", "WEDGE_LEGAL_EMAIL"),
    ("updated", "WEDGE_LEGAL_UPDATED"),
)


def load_legal_config(
    values: Mapping[str, Any] | object | None = None,
) -> dict[str, str]:
    """Read and trim the identity fields from resolved configuration.

    ``values`` defaults to the generated env module; tests pass a mapping to
    describe a configuration without touching the process environment. Any
    missing, non-string or blank value becomes an empty string.
    """

    source = ENV if values is None else values
    return {
        field: _text(_get(source, env_name)) for field, env_name in LEGAL_FIELDS
    }


def normalize_legal_config(values: Mapping[str, Any] | None) -> dict[str, str]:
    """Normalize an already-shaped identity mapping to all seven fields."""

    source = values if isinstance(values, Mapping) else {}
    return {field: _text(source.get(field)) for field, _ in LEGAL_FIELDS}


def _get(source: Mapping[str, Any] | object, key: str) -> Any:
    if isinstance(source, Mapping):
        return source.get(key)
    return getattr(source, key, None)


def _text(value: Any) -> str:
    return value.strip() if isinstance(value, str) else ""
