"""Tests for the English server message catalog (no language negotiation)."""

from __future__ import annotations

import pytest

from server.messages import MESSAGES, msg

# Auth messages added by `multi-user-identity`; every one is user-visible.
AUTH_KEYS = (
    "auth_token_missing",
    "auth_token_invalid",
    "auth_config_incomplete",
    "auth_mode_not_multi",
    "auth_email_invalid",
    "auth_link_invalid",
    "auth_rate_limited",
    "auth_smtp_not_configured",
    "auth_magic_link_failed",
    "auth_passkey_registration_failed",
    "auth_passkey_invalid",
    "auth_passkey_ceremony_invalid",
)

# Markers that would mean a German text slipped into the English catalog.
GERMAN_MARKERS = ("ß", "ä", "ö", "ü", "nicht", "Fehler", "ungültig", "abgelaufen")


def test_every_message_is_a_non_empty_english_string() -> None:
    assert MESSAGES
    for key, text in MESSAGES.items():
        assert isinstance(text, str), key
        assert text.strip(), key
        # The catalog has no de/en pairs any more – one English string per key.
        assert not isinstance(text, dict), key


def test_the_catalog_has_no_german_text() -> None:
    for key, text in MESSAGES.items():
        for marker in GERMAN_MARKERS:
            assert marker not in text, key


def test_every_auth_message_exists() -> None:
    for key in AUTH_KEYS:
        assert key in MESSAGES, key
        assert msg(key).strip()


def test_session_not_found_keeps_the_session_id() -> None:
    text = msg("session_not_found", session="abc-123")

    assert "abc-123" in text
    assert text.startswith("Session ")
    assert text.endswith(" not found.")


def test_auth_config_message_names_the_missing_variables() -> None:
    text = msg("auth_config_incomplete", variables="WEDGE_AUTH_RP_ID, WEDGE_SMTP_HOST")

    assert "WEDGE_AUTH_RP_ID, WEDGE_SMTP_HOST" in text
    assert text.startswith("Multi-user authentication is not configured")


def test_unknown_key_is_a_programming_error() -> None:
    with pytest.raises(KeyError):
        msg("does_not_exist")
