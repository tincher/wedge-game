"""Katalog der nutzersichtbaren API-Fehlermeldungen (nur Englisch).

Fehler- und Diagnosemeldungen sind in jeder Oberflächensprache englisch; der
Server führt deshalb keine Sprachverhandlung. Ein ``Accept-Language``-Header
wird nicht ausgewertet, es gibt keinen Default und keine Übersetzung.

Der Katalog enthält nur statische Meldungstexte. Nutzdaten (ACK-Struktur, CSV)
werden nie übersetzt; die Session-ID im Export-404 ist ein Parameter und bleibt
unverändert. Statuscodes, Response-Header und die Antwortstruktur sind
sprachunabhängig.
"""

from __future__ import annotations

MESSAGES: dict[str, str] = {
    "sync_not_configured": "Sync is not configured on this server (WEDGE_SYNC_SECRET is missing).",
    "sync_missing_secret": "Sync not authorized: Bearer secret is missing.",
    "sync_wrong_secret": "Sync not authorized: the secret is wrong.",
    "session_not_found": "Session {session} not found.",
}


def msg(key: str, **params: object) -> str:
    """Look up ``key`` and fill its ``{name}`` placeholders.

    The text is English for every request; ``params`` fill placeholders such as
    the session ID, which stays visible and is never translated.
    """

    template = MESSAGES[key]
    return template.format(**params) if params else template
