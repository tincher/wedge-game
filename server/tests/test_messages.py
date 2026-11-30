"""Tests für den Server-Meldungskatalog und die Sprachwahl."""

from __future__ import annotations

import pytest

from server.messages import DEFAULT_LANG, MESSAGES, msg, resolve_lang


def test_every_message_exists_in_german_and_english() -> None:
    assert MESSAGES
    for key, texts in MESSAGES.items():
        assert {"de", "en"} <= set(texts), key
        assert all(texts.values()), key


@pytest.mark.parametrize(
    "header",
    ["en", "en-US", "en-GB,en;q=0.9", "EN", " en "],
)
def test_english_tags_resolve_to_english(header: str) -> None:
    assert resolve_lang(header) == "en"


@pytest.mark.parametrize("header", [None, "", "de", "de-DE", "fr", "fr-FR,fr;q=0.9", "*"])
def test_everything_else_defaults_to_german(header: str | None) -> None:
    assert DEFAULT_LANG == "de"
    assert resolve_lang(header) == "de"


def test_session_not_found_keeps_the_session_id() -> None:
    german = msg("session_not_found", "de", session="abc-123")
    english = msg("session_not_found", "en", session="abc-123")

    assert "abc-123" in german
    assert "abc-123" in english
    assert german != english


def test_unknown_language_falls_back_to_german() -> None:
    assert msg("sync_wrong_secret", "fr") == MESSAGES["sync_wrong_secret"]["de"]
