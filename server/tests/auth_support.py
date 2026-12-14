"""Plain test data for the auth tests (no fixtures, importable by any module).

Everything is built from mappings, so no test has to touch the process
environment and no real email is ever sent.
"""

from __future__ import annotations

from server.auth.config import SmtpSettings

RP_ID = "tincher.test"
ORIGIN = "https://tincher.test"
MAGIC_LINK_URL = "https://tincher.test/app"

# A complete `multi` configuration; individual tests override single keys.
MULTI_ENV: dict[str, object] = {
    "WEDGE_AUTH_MODE": "multi",
    "WEDGE_AUTH_RP_ID": RP_ID,
    "WEDGE_AUTH_ORIGIN": ORIGIN,
    "WEDGE_AUTH_MAGIC_LINK_URL": MAGIC_LINK_URL,
    "WEDGE_AUTH_VERIFY_RATE_LIMIT": 10,
    "WEDGE_AUTH_TOKEN_TTL": 30,
    "WEDGE_AUTH_ALLOW_REGISTRATION": True,
    "WEDGE_SMTP_HOST": "smtp.tincher.test",
    "WEDGE_SMTP_PORT": 587,
    "WEDGE_SMTP_FROM": "wedge@tincher.test",
}


def multi_env(**overrides: object) -> dict[str, object]:
    """A complete multi-mode configuration with single values overridden."""

    values = dict(MULTI_ENV)
    values.update(overrides)
    return values


class CapturedMail:
    """Test double for the sign-in code email sender."""

    def __init__(self) -> None:
        self.sent: list[tuple[str, str, str | None]] = []

    def __call__(self, recipient: str, code: str, link: str | None = None) -> None:
        self.sent.append((recipient, code, link))

    @property
    def last_code(self) -> str:
        assert self.sent, "no sign-in code email was sent"
        return self.sent[-1][1]

    @property
    def last_link(self) -> str | None:
        assert self.sent, "no sign-in code email was sent"
        return self.sent[-1][2]

    @property
    def recipients(self) -> list[str]:
        return [address for address, _code, _link in self.sent]


def smtp_settings() -> SmtpSettings:
    return SmtpSettings(host="smtp.tincher.test", sender="wedge@tincher.test")
