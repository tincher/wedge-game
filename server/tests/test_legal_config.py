"""Runtime privacy-notice identity: env adapter, endpoint and image guard.

The identity is never committed and never baked into the web image; the server
reads ``WEDGE_LEGAL_*`` at runtime and serves the values unauthenticated at
``GET /api/legal-config``. ``server/entrypoint.sh`` refuses to start with
missing/malformed values unless placeholders are deliberately requested.
"""

from pathlib import Path
from types import SimpleNamespace

from fastapi.testclient import TestClient

from server.api import create_app
from server.auth.config import load_auth_settings
from server.legal_config import load_legal_config

REPO_ROOT = Path(__file__).resolve().parents[2]


def test_load_legal_config_trims_mapping_values() -> None:
    config = load_legal_config(
        {
            "WEDGE_LEGAL_NAME": "  Erika Mustermann ",
            "WEDGE_LEGAL_STREET": " Musterweg 3 ",
            "WEDGE_LEGAL_POSTAL_CODE": " 12345 ",
            "WEDGE_LEGAL_CITY": " Musterstadt ",
            "WEDGE_LEGAL_COUNTRY": " de ",
            "WEDGE_LEGAL_EMAIL": " privacy@example.test ",
            "WEDGE_LEGAL_UPDATED": " 2027-01 ",
        }
    )

    assert config == {
        "name": "Erika Mustermann",
        "street": "Musterweg 3",
        "postalCode": "12345",
        "city": "Musterstadt",
        "country": "de",
        "email": "privacy@example.test",
        "updated": "2027-01",
    }


def test_load_legal_config_uses_attrs_and_turns_missing_into_empty_strings() -> None:
    source = SimpleNamespace(
        WEDGE_LEGAL_NAME=" Erika ",
        WEDGE_LEGAL_STREET=None,
    )

    config = load_legal_config(source)

    assert config["name"] == "Erika"
    assert config["street"] == ""
    assert config["updated"] == ""
    assert set(config) == {
        "name",
        "street",
        "postalCode",
        "city",
        "country",
        "email",
        "updated",
    }


def test_legal_config_endpoint_is_public_and_no_store(storage) -> None:
    identity = {
        "name": "Erika Mustermann",
        "street": "Musterweg 3",
        "postalCode": "12345",
        "city": "Musterstadt",
        "country": "AT",
        "email": "privacy@example.test",
        "updated": "2027-01",
    }
    app = create_app(
        storage=storage,
        auth_settings=load_auth_settings({}),
        legal_config=identity,
    )

    response = TestClient(app).get("/api/legal-config")

    assert response.status_code == 200
    assert response.json() == identity
    assert response.headers["cache-control"] == "no-store"


def test_legal_config_endpoint_returns_empty_fields_when_unconfigured(storage) -> None:
    app = create_app(
        storage=storage,
        auth_settings=load_auth_settings({}),
        legal_config={},
    )

    response = TestClient(app).get("/api/legal-config")

    assert response.status_code == 200
    assert response.json() == {
        "name": "",
        "street": "",
        "postalCode": "",
        "city": "",
        "country": "",
        "email": "",
        "updated": "",
    }


def test_server_entrypoint_runs_the_startup_guard() -> None:
    entrypoint = (REPO_ROOT / "server" / "entrypoint.sh").read_text(encoding="utf-8")
    dockerfile = (REPO_ROOT / "server" / "Dockerfile").read_text(encoding="utf-8")

    assert "/usr/local/bin/check-legal-config.sh" in entrypoint
    assert "scripts/check-legal-config.sh /usr/local/bin/check-legal-config.sh" in dockerfile


def test_web_image_does_not_bake_the_identity() -> None:
    dockerfile = "\n".join(
        line
        for line in (REPO_ROOT / "app" / "Dockerfile").read_text(encoding="utf-8").splitlines()
        if not line.lstrip().startswith("#")
    )
    vite_config = "\n".join(
        line
        for line in (REPO_ROOT / "app" / "vite.config.js").read_text(encoding="utf-8").splitlines()
        if not line.lstrip().startswith("//")
    )

    assert "WEDGE_LEGAL" not in dockerfile
    assert "__WEDGE_LEGAL__" not in vite_config
