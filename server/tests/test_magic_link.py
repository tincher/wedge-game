"""Sign-in code: request, verify, single use, expiry, rate limit, SMTP delivery.

The endpoint must never reveal whether an email exists: the request answers
identically for a new, an already-registered and a registration-disabled
address, and verify failures are indistinguishable between unknown, used,
invalidated and expired codes. The code is only ever delivered by email, never
in a response.
"""

from __future__ import annotations

import logging
import smtplib
import sqlite3
from dataclasses import replace
from datetime import timedelta

import pytest
from fastapi.testclient import TestClient

from auth_support import MAGIC_LINK_URL, multi_env
from server.api import create_app
from server.auth.config import load_auth_settings
from server.auth.mail import MailDeliveryError, magic_link_message, send_magic_link
from server.auth.rate_limit import VerifyRateLimiter
from server.auth.tokens import (
    CODE_ALPHABET,
    CODE_LENGTH,
    generate_sign_in_code,
    hash_token,
    isoformat,
    normalize_sign_in_code,
    now,
)
from server.db import Storage
from server.messages import MESSAGES

LANGUAGE_HEADERS = [
    pytest.param({"Accept-Language": "de-DE"}, id="de"),
    pytest.param({"Accept-Language": "en-US"}, id="en"),
    pytest.param({}, id="no-header"),
]


def request_link(client: TestClient, email: str = "a@example.com"):
    return client.post("/api/auth/magic-link", json={"email": email})


def verify(client: TestClient, code: str):
    return client.post("/api/auth/verify", json={"code": code})


# --- Request ----------------------------------------------------------------


def test_request_sends_a_code_and_returns_no_code(multi_client, mail) -> None:
    response = request_link(multi_client)

    assert response.status_code == 202
    assert response.json() == {"status": "accepted"}
    assert mail.recipients == ["a@example.com"]
    assert mail.last_link == f"{MAGIC_LINK_URL}#verify={mail.last_code}"

    code = mail.last_code
    assert code not in response.text
    assert len(code) == CODE_LENGTH == 8
    assert set(code) <= set(CODE_ALPHABET)
    assert not set(code) & set("ILOU")


def test_generated_codes_use_the_unambiguous_alphabet() -> None:
    assert len(CODE_ALPHABET) == 32
    assert CODE_ALPHABET == CODE_ALPHABET.upper()
    assert not set(CODE_ALPHABET) & set("ILOU")
    for _ in range(200):
        code = generate_sign_in_code()
        assert len(code) == 8
        assert set(code) <= set(CODE_ALPHABET)


def test_normalization_hashes_typed_variants_identically() -> None:
    assert normalize_sign_in_code(" k7mq-2xpd ") == "K7MQ2XPD"
    assert normalize_sign_in_code("K7MQ 2XPD") == "K7MQ2XPD"
    assert hash_token(normalize_sign_in_code("k7mq-2xpd")) == hash_token("K7MQ2XPD")


def test_linkless_request_sends_only_the_code(storage, mail) -> None:
    settings = load_auth_settings(multi_env(WEDGE_AUTH_MAGIC_LINK_URL=""))
    client = TestClient(
        create_app(storage=storage, auth_settings=settings, email_sender=mail)
    )

    response = request_link(client)

    assert response.status_code == 202
    assert mail.last_link is None
    assert len(mail.last_code) == 8
    assert mail.last_code not in response.text
    assert verify(client, mail.last_code).status_code == 200


def test_request_stores_only_the_hashed_code(multi_client, mail, storage) -> None:
    request_link(multi_client)
    code = mail.last_code

    with sqlite3.connect(storage.db_path) as connection:
        by_raw = connection.execute(
            "SELECT COUNT(*) FROM magic_link_codes WHERE code_hash = ?", (code,)
        ).fetchone()[0]
        by_hash = connection.execute(
            "SELECT COUNT(*) FROM magic_link_codes WHERE code_hash = ?",
            (hash_token(code),),
        ).fetchone()[0]

    assert by_raw == 0
    assert by_hash == 1


def test_verify_creates_the_account_and_issues_a_session(multi_client, mail, storage) -> None:
    request_link(multi_client, "New.User@Example.com")
    code = mail.last_code

    response = verify(multi_client, code)

    assert response.status_code == 200
    body = response.json()
    assert body["user"]["email"] == "new.user@example.com"
    assert body["token"]
    assert body["expiresAt"]
    assert code not in response.text

    # The token authorizes the data endpoints as that account.
    exported = multi_client.get(
        "/api/export", headers={"Authorization": f"Bearer {body['token']}"}
    )
    assert exported.status_code == 200
    assert storage.find_user_by_email("new.user@example.com") is not None


def test_existing_email_signs_in_without_a_second_account(multi_client, mail, storage) -> None:
    request_link(multi_client, "a@example.com")
    first = verify(multi_client, mail.last_code)
    request_link(multi_client, "a@example.com")
    second = verify(multi_client, mail.last_code)

    assert first.status_code == 200
    assert second.status_code == 200
    assert first.json()["user"]["id"] == second.json()["user"]["id"]
    assert len(
        [u for u in [storage.find_user_by_email("a@example.com")] if u is not None]
    ) == 1


@pytest.mark.parametrize("language_headers", LANGUAGE_HEADERS)
def test_reused_and_unknown_codes_are_identical(
    multi_client, mail, language_headers
) -> None:
    request_link(multi_client)
    code = mail.last_code
    assert verify(multi_client, code).status_code == 200

    reused = multi_client.post(
        "/api/auth/verify", json={"code": code}, headers=language_headers
    )
    unknown = multi_client.post(
        "/api/auth/verify", json={"code": "BBBBBBBB"}, headers=language_headers
    )

    assert reused.status_code == unknown.status_code == 401
    assert reused.json() == unknown.json() == {"detail": MESSAGES["auth_link_invalid"]}
    assert reused.headers["www-authenticate"] == "Bearer"
    assert unknown.headers["www-authenticate"] == "Bearer"


@pytest.mark.parametrize(
    "typed",
    [
        pytest.param(lambda code: code.lower(), id="lowercase"),
        pytest.param(
            lambda code: f"{code[:4].lower()}-{code[4:].lower()}",
            id="grouped-lowercase",
        ),
        pytest.param(lambda code: f"{code[:4]}-{code[4:]}", id="grouped-uppercase"),
        pytest.param(lambda code: f"{code[:4]} {code[4:]}", id="space-separated"),
        pytest.param(lambda code: f" {code[:4]}-{code[4:]} ", id="padded"),
    ],
)
def test_typed_code_variants_verify(multi_client, mail, typed) -> None:
    request_link(multi_client)
    code = mail.last_code

    response = verify(multi_client, typed(code))

    assert response.status_code == 200
    assert response.json()["user"]["email"] == "a@example.com"


def test_legacy_64_char_hex_code_still_verifies(multi_client, storage) -> None:
    email = "a@example.com"
    legacy_code = "0123456789abcdef" * 4
    created = now()
    storage.create_magic_link(
        code_hash=hash_token(legacy_code),
        email=email,
        created_at=isoformat(created),
        expires_at=isoformat(created + timedelta(minutes=15)),
    )

    response = verify(multi_client, legacy_code)

    assert response.status_code == 200
    assert response.json()["user"]["email"] == email


def test_unknown_used_invalidated_and_expired_codes_are_indistinguishable(
    multi_client, mail, storage
) -> None:
    unknown = verify(multi_client, "BBBBBBBB")

    request_link(multi_client, "used@example.com")
    used_code = mail.last_code
    assert verify(multi_client, used_code).status_code == 200
    used = verify(multi_client, used_code)

    request_link(multi_client, "invalidated@example.com")
    old_code = mail.last_code
    request_link(multi_client, "invalidated@example.com")
    invalidated = verify(multi_client, old_code)

    expired_at = now() - timedelta(minutes=16)
    expired_code = "EXPZZZZZ"
    storage.create_magic_link(
        code_hash=hash_token(expired_code),
        email="expired@example.com",
        created_at=isoformat(expired_at),
        expires_at=isoformat(expired_at),
    )
    expired = verify(multi_client, expired_code)

    responses = [unknown, used, invalidated, expired]
    assert {response.status_code for response in responses} == {401}
    assert {response.text for response in responses} == {
        '{"detail":"' + MESSAGES["auth_link_invalid"] + '"}'
    }
    assert {
        response.headers.get("www-authenticate") for response in responses
    } == {"Bearer"}


def test_newer_code_invalidates_the_older_one(multi_client, mail) -> None:
    request_link(multi_client, "a@example.com")
    first = mail.last_code
    request_link(multi_client, "a@example.com")
    second = mail.last_code

    assert first != second
    assert verify(multi_client, first).status_code == 401
    assert verify(multi_client, second).status_code == 200


def test_new_request_keeps_consumed_rows_and_their_used_at(
    multi_client, mail, storage
) -> None:
    request_link(multi_client, "a@example.com")
    used_code = mail.last_code
    assert verify(multi_client, used_code).status_code == 200
    with sqlite3.connect(storage.db_path) as connection:
        used_at_before = connection.execute(
            "SELECT used_at FROM magic_link_codes WHERE code_hash = ?",
            (hash_token(used_code),),
        ).fetchone()[0]
    assert used_at_before is not None

    request_link(multi_client, "a@example.com")
    invalidated_code = mail.last_code
    request_link(multi_client, "a@example.com")
    newest_code = mail.last_code

    with sqlite3.connect(storage.db_path) as connection:
        used_row = connection.execute(
            "SELECT used_at FROM magic_link_codes WHERE code_hash = ?",
            (hash_token(used_code),),
        ).fetchone()
        invalidated_row = connection.execute(
            "SELECT used_at FROM magic_link_codes WHERE code_hash = ?",
            (hash_token(invalidated_code),),
        ).fetchone()

    assert used_row is not None
    assert used_row[0] == used_at_before
    assert invalidated_row is None
    assert verify(multi_client, invalidated_code).status_code == 401
    assert verify(multi_client, newest_code).status_code == 200


def test_expired_code_is_rejected(multi_client, storage) -> None:
    email = "a@example.com"
    expired_at = now() - timedelta(minutes=16)
    code = "expired-code"
    storage.create_magic_link(
        code_hash=hash_token(code),
        email=email,
        created_at=isoformat(expired_at),
        expires_at=isoformat(expired_at),
    )

    response = verify(multi_client, code)

    assert response.status_code == 401
    assert response.json() == {"detail": MESSAGES["auth_link_invalid"]}


def test_code_is_bound_to_the_requested_email(multi_client, mail) -> None:
    request_link(multi_client, "a@example.com")

    response = verify(multi_client, mail.last_code)

    assert response.status_code == 200
    assert response.json()["user"]["email"] == "a@example.com"


def test_invalid_email_is_rejected_with_english_text(multi_client) -> None:
    response = multi_client.post("/api/auth/magic-link", json={"email": "not-an-email"})

    assert response.status_code == 400
    assert response.json() == {"detail": MESSAGES["auth_email_invalid"]}


# --- Rate limit -------------------------------------------------------------


def test_verify_rate_limit_returns_429_without_a_session(storage, multi_settings, mail) -> None:
    client = TestClient(
        create_app(
            storage=storage,
            auth_settings=multi_settings,
            email_sender=mail,
            verify_limiter=VerifyRateLimiter(limit=2),
        )
    )
    request_link(client)
    code = mail.last_code

    assert verify(client, code).status_code == 200  # attempt 1
    assert verify(client, "x").status_code == 401  # attempt 2
    limited = verify(client, "y")  # attempt 3

    assert limited.status_code == 429
    assert limited.json() == {"detail": MESSAGES["auth_rate_limited"]}
    assert "www-authenticate" not in limited.headers


@pytest.mark.parametrize("language_headers", LANGUAGE_HEADERS)
def test_rate_limit_detail_is_english_for_every_request(
    storage, multi_settings, mail, language_headers
) -> None:
    client = TestClient(
        create_app(
            storage=storage,
            auth_settings=multi_settings,
            email_sender=mail,
            verify_limiter=VerifyRateLimiter(limit=1),
        )
    )
    assert verify(client, "first").status_code == 401

    limited = client.post(
        "/api/auth/verify", json={"code": "second"}, headers=language_headers
    )

    assert limited.status_code == 429
    assert limited.json() == {"detail": MESSAGES["auth_rate_limited"]}


def test_rate_limited_attempt_does_not_burn_a_valid_code(
    storage, multi_settings, mail
) -> None:
    clock = [0.0]
    client = TestClient(
        create_app(
            storage=storage,
            auth_settings=multi_settings,
            email_sender=mail,
            verify_limiter=VerifyRateLimiter(limit=1, clock=lambda: clock[0]),
        )
    )
    request_link(client)
    code = mail.last_code

    assert verify(client, "guessed").status_code == 401
    assert verify(client, code).status_code == 429

    # A new window opens after 15 minutes; the untouched code still works.
    clock[0] = 16 * 60
    assert verify(client, code).status_code == 200


def test_rate_limit_counts_per_client_ip(storage, multi_settings, mail) -> None:
    app = create_app(
        storage=storage,
        auth_settings=multi_settings,
        email_sender=mail,
        verify_limiter=VerifyRateLimiter(limit=1),
    )
    first_ip = TestClient(app, client=("10.0.0.1", 1000))
    second_ip = TestClient(app, client=("10.0.0.2", 1000))

    assert verify(first_ip, "a").status_code == 401  # spends 10.0.0.1's budget
    assert verify(first_ip, "b").status_code == 429
    # Another client keeps its own budget.
    assert verify(second_ip, "c").status_code == 401


# --- Registration toggle and anti-enumeration -------------------------------


def test_registration_disabled_leaves_unknown_emails_without_a_link(
    storage, mail
) -> None:
    settings = load_auth_settings(multi_env(WEDGE_AUTH_ALLOW_REGISTRATION=False))
    client = TestClient(
        create_app(storage=storage, auth_settings=settings, email_sender=mail)
    )

    response = request_link(client, "new@example.com")

    assert response.status_code == 202
    assert response.json() == {"status": "accepted"}
    assert mail.sent == []
    assert storage.find_user_by_email("new@example.com") is None


def test_registration_disabled_still_signs_existing_users_in(storage, mail) -> None:
    settings = load_auth_settings(multi_env(WEDGE_AUTH_ALLOW_REGISTRATION=False))
    client = TestClient(
        create_app(storage=storage, auth_settings=settings, email_sender=mail)
    )
    storage.get_or_create_user("known@example.com")

    request_link(client, "known@example.com")

    assert mail.recipients == ["known@example.com"]
    assert verify(client, mail.last_code).status_code == 200


def test_request_response_is_identical_for_new_existing_and_disabled(storage, mail) -> None:
    open_settings = load_auth_settings(multi_env())
    closed_settings = load_auth_settings(multi_env(WEDGE_AUTH_ALLOW_REGISTRATION=False))
    open_client = TestClient(
        create_app(storage=storage, auth_settings=open_settings, email_sender=mail)
    )
    closed_client = TestClient(
        create_app(storage=storage, auth_settings=closed_settings, email_sender=mail)
    )
    storage.get_or_create_user("known@example.com")

    responses = [
        request_link(open_client, "new@example.com"),
        request_link(open_client, "known@example.com"),
        request_link(closed_client, "new@example.com"),
        request_link(closed_client, "known@example.com"),
    ]

    assert {(r.status_code, r.text) for r in responses} == {(202, '{"status":"accepted"}')}
    # Only the two deliveries that are allowed actually send mail.
    assert mail.recipients == ["new@example.com", "known@example.com", "known@example.com"]


def test_registration_creates_nothing_without_following_the_link(
    multi_client, mail, storage
) -> None:
    request_link(multi_client, "new@example.com")

    assert storage.find_user_by_email("new@example.com") is None


# --- SMTP delivery ----------------------------------------------------------


class FakeSmtp:
    """Stand-in for ``smtplib.SMTP`` that records the sent message."""

    sent: list[tuple[str, int, object]] = []
    starttls_called = False
    events: list[str] = []

    def __init__(self, host: str, port: int, timeout: float | None = None) -> None:
        self.host = host
        self.port = port
        self.timeout = timeout
        FakeSmtp.events.append("connect")

    def __enter__(self) -> "FakeSmtp":
        return self

    def __exit__(self, *exc) -> None:
        return None

    def ehlo(self) -> tuple[int, bytes]:
        FakeSmtp.events.append("ehlo")
        return (250, b"ok")

    def has_extn(self, name: str) -> bool:
        FakeSmtp.events.append(f"has_extn:{name}")
        return name == "starttls"

    def starttls(self) -> None:
        FakeSmtp.events.append("starttls")
        FakeSmtp.starttls_called = True

    def login(self, username: str, password: str) -> None:
        FakeSmtp.events.append("login")
        self.credentials = (username, password)

    def send_message(self, message) -> None:
        FakeSmtp.events.append("send")
        FakeSmtp.sent.append((self.host, self.port, message))


class EhloAwareSmtp(FakeSmtp):
    """A relay like Gmail: STARTTLS and AUTH appear only after EHLO.

    Before the fix the connection checked ``has_extn("starttls")`` without
    greeting the relay first, saw no extensions, skipped the upgrade and the
    login failed with ``SMTPNotSupportedError``.
    """

    greeted = False
    upgraded = False

    def __init__(self, host: str, port: int, timeout: float | None = None) -> None:
        super().__init__(host, port, timeout)
        EhloAwareSmtp.greeted = False
        EhloAwareSmtp.upgraded = False

    def ehlo(self) -> tuple[int, bytes]:
        EhloAwareSmtp.greeted = True
        return super().ehlo()

    def has_extn(self, name: str) -> bool:
        FakeSmtp.events.append(f"has_extn:{name}")
        return EhloAwareSmtp.greeted and name == "starttls"

    def starttls(self) -> None:
        super().starttls()
        EhloAwareSmtp.upgraded = True

    def login(self, username: str, password: str) -> None:
        if not EhloAwareSmtp.upgraded:
            raise smtplib.SMTPNotSupportedError(
                "SMTP AUTH extension not supported by server."
            )
        super().login(username, password)


def test_send_magic_link_puts_the_link_into_the_email(monkeypatch) -> None:
    FakeSmtp.sent = []
    FakeSmtp.starttls_called = False
    FakeSmtp.events = []
    monkeypatch.setattr(smtplib, "SMTP", FakeSmtp)

    from auth_support import smtp_settings

    send_magic_link(
        smtp_settings(),
        recipient="a@example.com",
        code="K7MQ2XPD",
        link="https://tincher.test/app#verify=K7MQ2XPD",
    )

    assert len(FakeSmtp.sent) == 1
    host, port, message = FakeSmtp.sent[0]
    assert (host, port) == ("smtp.tincher.test", 587)
    assert FakeSmtp.starttls_called is True
    assert message["To"] == "a@example.com"
    assert message["From"] == "wedge@tincher.test"
    assert message["Subject"] == "Your Wedge Game sign-in code"
    content = message.get_content()
    assert "K7MQ-2XPD" in content
    assert "https://tincher.test/app#verify=K7MQ2XPD" in content


def test_send_magic_link_greets_with_ehlo_before_starttls(monkeypatch) -> None:
    """Regression: a relay that advertises STARTTLS/AUTH only after EHLO.

    ``smtplib.SMTP`` reads just the greeting in its constructor, so the
    extension check is only meaningful after an explicit EHLO.
    """

    FakeSmtp.sent = []
    FakeSmtp.events = []
    monkeypatch.setattr(smtplib, "SMTP", EhloAwareSmtp)

    from auth_support import smtp_settings

    smtp = replace(
        smtp_settings(), username="wedge@tincher.test", password="app-password"
    )

    send_magic_link(
        smtp,
        recipient="a@example.com",
        code="K7MQ2XPD",
        link="https://tincher.test/app#verify=K7MQ2XPD",
    )

    assert EhloAwareSmtp.upgraded is True
    assert FakeSmtp.events.index("ehlo") < FakeSmtp.events.index("has_extn:starttls")
    assert FakeSmtp.events.index("starttls") < FakeSmtp.events.index("login")
    assert len(FakeSmtp.sent) == 1


class PlainSmtp(FakeSmtp):
    """A relay without STARTTLS support."""

    def has_extn(self, name: str) -> bool:
        return False


def test_send_magic_link_without_starttls_still_delivers(monkeypatch) -> None:
    FakeSmtp.sent = []
    FakeSmtp.starttls_called = False
    monkeypatch.setattr(smtplib, "SMTP", PlainSmtp)

    from auth_support import smtp_settings

    send_magic_link(
        smtp_settings(),
        recipient="a@example.com",
        code="K7MQ2XPD",
        link="https://tincher.test/app#verify=K7MQ2XPD",
    )

    assert FakeSmtp.starttls_called is False
    assert len(FakeSmtp.sent) == 1


def test_magic_link_message_puts_the_code_first_without_a_link() -> None:
    message = magic_link_message(
        sender="wedge@tincher.test",
        recipient="a@example.com",
        code="K7MQ2XPD",
    )

    content = message.get_content()
    assert message["Subject"] == "Your Wedge Game sign-in code"
    assert "15 minutes" in content
    assert "K7MQ-2XPD" in content
    assert "#verify=" not in content
    assert "https://" not in content


def test_magic_link_message_appends_the_optional_link() -> None:
    message = magic_link_message(
        sender="wedge@tincher.test",
        recipient="a@example.com",
        code="K7MQ2XPD",
        link="https://tincher.test/app#verify=K7MQ2XPD",
    )

    content = message.get_content()
    assert "K7MQ-2XPD" in content
    assert "https://tincher.test/app#verify=K7MQ2XPD" in content
    assert content.index("K7MQ-2XPD") < content.index("https://tincher.test")


def test_send_magic_link_without_configuration_fails() -> None:
    with pytest.raises(MailDeliveryError):
        send_magic_link(
            None,
            recipient="a@example.com",
            code="K7MQ2XPD",
            link="https://x/#verify=K7MQ2XPD",
        )


def test_multi_mode_without_smtp_rejects_link_issuance(
    storage, multi_settings, mail
) -> None:
    app = create_app(storage=storage, auth_settings=multi_settings, email_sender=mail)
    # Startup already refuses a multi server without SMTP (test_auth_config);
    # the endpoint guard is the second line of defence if the relay is lost.
    app.state.auth_settings = replace(multi_settings, smtp=None)
    client = TestClient(app)

    response = request_link(client, "a@example.com")

    assert response.status_code == 503
    assert response.json() == {"detail": MESSAGES["auth_smtp_not_configured"]}
    assert mail.sent == []


class RejectingLoginSmtp(FakeSmtp):
    """A relay that refuses the login (wrong/expired app password)."""

    def login(self, username: str, password: str) -> None:
        raise smtplib.SMTPAuthenticationError(
            535, b"5.7.8 Username and Password not accepted."
        )


def test_failed_delivery_is_logged_with_cause_and_without_credentials(
    storage, caplog, monkeypatch
) -> None:
    """A 503 must leave the relay's answer in the log, but never the password."""

    monkeypatch.setattr(smtplib, "SMTP", RejectingLoginSmtp)
    settings = load_auth_settings(
        multi_env(
            WEDGE_SMTP_USERNAME="wedge@tincher.test",
            WEDGE_SMTP_PASSWORD="app-password-not-for-logs",
        )
    )
    client = TestClient(create_app(storage=storage, auth_settings=settings))

    with caplog.at_level(logging.WARNING, logger="server.api.auth_routes"):
        response = request_link(client, "a@example.com")

    assert response.status_code == 503
    assert response.json() == {"detail": MESSAGES["auth_magic_link_failed"]}
    assert "SMTPAuthenticationError" in caplog.text
    assert "5.7.8 Username and Password not accepted." in caplog.text
    assert "smtp.tincher.test:587" in caplog.text
    assert "app-password-not-for-logs" not in caplog.text


# --- Mode guard -------------------------------------------------------------


def test_auth_endpoints_explain_single_mode(storage) -> None:
    client = TestClient(
        create_app(storage=storage, auth_settings=load_auth_settings({}))
    )

    response = request_link(client)

    assert response.status_code == 400
    assert response.json() == {"detail": MESSAGES["auth_mode_not_multi"]}


def test_mode_endpoint_stays_public_in_single_mode(storage) -> None:
    client = TestClient(
        create_app(storage=storage, auth_settings=load_auth_settings({}))
    )

    assert client.get("/api/auth/mode").status_code == 200
