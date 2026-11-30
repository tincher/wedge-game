"""Katalog der nutzersichtbaren API-Meldungen (Deutsch/Englisch).

Die Sprache eines Requests kommt allein aus ``Accept-Language``: Tags, die mit
``en`` beginnen, ergeben Englisch, alles andere – inklusive fehlendem Header –
Deutsch. Damit bleibt das Verhalten für Bestandsclients unverändert (Default
Deutsch).

Der Katalog enthält nur statische Meldungstexte. Nutzdaten (ACK-Struktur, CSV)
werden nie übersetzt; die Session-ID im Export-404 ist ein Parameter und bleibt
unverändert. Statuscodes, Response-Header und die Antwortstruktur sind
sprachunabhängig.
"""

from __future__ import annotations

from fastapi import Request

DEFAULT_LANG = "de"

MESSAGES: dict[str, dict[str, str]] = {
    "sync_not_configured": {
        "de": "Sync ist auf diesem Server nicht konfiguriert (WEDGE_SYNC_SECRET fehlt).",
        "en": "Sync is not configured on this server (WEDGE_SYNC_SECRET is missing).",
    },
    "sync_missing_secret": {
        "de": "Sync nicht autorisiert: Bearer-Secret fehlt.",
        "en": "Sync not authorized: Bearer secret is missing.",
    },
    "sync_wrong_secret": {
        "de": "Sync nicht autorisiert: Secret ist falsch.",
        "en": "Sync not authorized: the secret is wrong.",
    },
    "session_not_found": {
        "de": "Session {session} nicht gefunden.",
        "en": "Session {session} not found.",
    },
}


def resolve_lang(accept_language: str | None) -> str:
    """Return the response language for an ``Accept-Language`` header value.

    Deliberately lightweight (no quality factors): ``en*`` → ``en``, everything
    else → ``de``.
    """

    if (accept_language or "").strip().lower().startswith("en"):
        return "en"
    return DEFAULT_LANG


def request_lang(request: Request) -> str:
    """Resolve the response language from a request's ``Accept-Language``."""

    return resolve_lang(request.headers.get("accept-language"))


def msg(key: str, lang: str, **params: object) -> str:
    """Look up ``key`` in ``lang`` (unknown languages fall back to German).

    ``params`` fill the ``{name}`` placeholders; the session ID stays visible
    and is never translated.
    """

    template = MESSAGES[key].get(lang) or MESSAGES[key][DEFAULT_LANG]
    return template.format(**params) if params else template
