"""Guard against host configuration leaking into the server container.

``varlock run -- docker compose …`` exports the resolved schema values (the
host workflow's ``127.0.0.1``, ``server/data/wedge.db``, ``development``) into
the caller's shell before compose starts. While the compose file interpolated
them (``${WEDGE_HOST:-0.0.0.0}``), they reached the container: uvicorn bound
loopback and Caddy answered 502 while the healthcheck stayed green, and the
SQLite file was written into the container layer instead of the ``/data``
volume.

The container-internal values are therefore pinned literals in
``docker-compose.yml``. These tests fail as soon as one of them becomes
interpolable again, without needing Docker or Compose.
"""

from pathlib import Path

import pytest

REPO_ROOT = Path(__file__).resolve().parents[2]
COMPOSE_FILES = (
    "docker-compose.yml",
    "docker-compose.varlock.yml",
    "docker-compose.pull.yml",
)

# What the server container must always get, independent of the caller's env.
PINNED = {
    "WEDGE_HOST": "0.0.0.0",
    "WEDGE_DB_PATH": "/data/wedge.db",
    "WEDGE_ENV": "production",
}


def server_environment(filename: str) -> dict[str, str]:
    """Return the literal ``services.server.environment`` map of a compose file.

    A minimal indentation scan keeps the test free of a YAML dependency (the
    server project does not ship one).
    """

    environment: dict[str, str] = {}
    in_server = False
    in_environment = False

    for line in (REPO_ROOT / filename).read_text(encoding="utf-8").splitlines():
        stripped = line.strip()
        if not stripped or stripped.startswith("#"):
            continue
        indent = len(line) - len(line.lstrip())

        if indent == 2 and stripped.endswith(":"):
            in_server = stripped[:-1] == "server"
            in_environment = False
            continue
        if in_server and indent == 4 and stripped.endswith(":"):
            in_environment = stripped[:-1] == "environment"
            continue
        if in_server and in_environment and indent > 4:
            key, _, value = stripped.partition(":")
            environment[key.strip()] = value.strip().strip('"')

    return environment


@pytest.mark.parametrize("key", sorted(PINNED))
def test_server_container_values_are_pinned_literals(key: str) -> None:
    assert server_environment("docker-compose.yml").get(key) == PINNED[key]


@pytest.mark.parametrize("filename", COMPOSE_FILES)
@pytest.mark.parametrize("key", sorted(PINNED))
def test_compose_files_never_interpolate_container_internal_values(
    filename: str, key: str
) -> None:
    """Comments may quote the trap; the configuration itself must not use it."""

    code = "\n".join(
        line
        for line in (REPO_ROOT / filename).read_text(encoding="utf-8").splitlines()
        if not line.lstrip().startswith("#")
    )

    assert "${" + key not in code, (
        f"{filename} interpolates ${key}: a host-workflow value from "
        "varlock/compose would land in the container again (loopback bind, "
        "database in the container layer). Pin the container value instead."
    )


def test_port_stays_overridable() -> None:
    """WEDGE_PORT is intentionally the only interpolated container value."""

    assert (
        server_environment("docker-compose.yml").get("WEDGE_PORT")
        == "${WEDGE_PORT:-8000}"
    )


@pytest.mark.parametrize("key", sorted(PINNED))
def test_pull_file_pins_the_container_values(key: str) -> None:
    """The pull variant deploys the same container values as the build file."""

    assert server_environment("docker-compose.pull.yml").get(key) == PINNED[key]


def test_pull_file_keeps_the_port_as_the_only_interpolated_value() -> None:
    assert server_environment("docker-compose.pull.yml") == {
        **PINNED,
        "WEDGE_PORT": "${WEDGE_PORT:-8000}",
    }


def test_varlock_override_does_not_redefine_the_container_values() -> None:
    """The override only swaps the entrypoint and the mounts."""

    assert server_environment("docker-compose.varlock.yml") == {}
