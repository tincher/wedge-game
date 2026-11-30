"""Tests für den englischen Server-Meldungskatalog (keine Sprachverhandlung)."""

from __future__ import annotations

import pytest

from server.messages import MESSAGES, msg


def test_every_message_is_a_non_empty_english_string() -> None:
    assert MESSAGES
    for key, text in MESSAGES.items():
        assert isinstance(text, str), key
        assert text.strip(), key
        # The catalog has no de/en pairs any more – one English string per key.
        assert not isinstance(text, dict), key


def test_session_not_found_keeps_the_session_id() -> None:
    text = msg("session_not_found", session="abc-123")

    assert "abc-123" in text
    assert text.startswith("Session ")
    assert text.endswith(" not found.")


def test_unknown_key_is_a_programming_error() -> None:
    with pytest.raises(KeyError):
        msg("does_not_exist")
