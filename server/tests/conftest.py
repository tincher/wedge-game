"""Shared fixtures for the server tests.

The auth tests use a complete ``multi`` configuration, a capturing email sender
and one client per mode. Everything else runs in ``single`` mode regardless of
the developer's local configuration (see ``pinned_auth_mode``).
"""

from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from auth_support import CapturedMail, multi_env
from server.api import create_app
from server.auth import config as auth_config
from server.auth.config import AuthSettings, load_auth_settings
from server.db import Storage


@pytest.fixture(autouse=True)
def pinned_auth_mode(monkeypatch) -> None:
    """Keep the suite independent of the developer's ``.env.local``.

    An app created without explicit ``auth_settings`` resolves the mode from the
    generated env module, so a local ``WEDGE_AUTH_MODE=multi`` would silently turn
    every single-mode test multi (and fail it on the missing shared secret). The
    suite therefore pins ``single`` as the resolved default; the auth tests opt
    into ``multi`` explicitly through ``multi_settings``/``multi_env()``, so real
    multi-mode coverage is unchanged.
    """

    monkeypatch.setattr(auth_config, "ENV", {"WEDGE_AUTH_MODE": "single"})


@pytest.fixture
def storage(tmp_path) -> Storage:
    store = Storage(tmp_path / "wedge.db")
    store.init_schema()
    return store


@pytest.fixture
def multi_settings() -> AuthSettings:
    return load_auth_settings(multi_env())


@pytest.fixture
def mail() -> CapturedMail:
    return CapturedMail()


@pytest.fixture
def multi_client(storage, multi_settings, mail) -> TestClient:
    return TestClient(
        create_app(storage=storage, auth_settings=multi_settings, email_sender=mail)
    )


@pytest.fixture
def single_settings() -> AuthSettings:
    return load_auth_settings({})
