import os
from pathlib import Path

from fastapi import FastAPI

from server.api import create_app
from server.api.config import get_db_path
from server.env import ENV


def test_db_path_matches_resolved_env() -> None:
    assert get_db_path() == Path(ENV.WEDGE_DB_PATH)


def test_db_path_is_also_a_plain_env_var() -> None:
    assert Path(os.environ["WEDGE_DB_PATH"]) == get_db_path()


def test_create_app_registers_health_route() -> None:
    app = create_app()

    assert isinstance(app, FastAPI)
    assert "/api/health" in {route.path for route in app.routes}
