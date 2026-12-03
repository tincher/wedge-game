"""Shared fixtures for the server tests.

The auth tests use a complete ``multi`` configuration, a capturing email sender
and one client per mode.
"""

from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from auth_support import CapturedMail, multi_env
from server.api import create_app
from server.auth.config import AuthSettings, load_auth_settings
from server.db import Storage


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
