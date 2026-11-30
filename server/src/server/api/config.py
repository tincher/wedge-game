"""Access to the varlock-generated server configuration."""

from pathlib import Path

from server.env import ENV


def get_db_path() -> Path:
    """Return the SQLite database path configured via ``.env.schema``.

    The default (``server/data/wedge.db``) and validation live in the committed
    schema; varlock injects the resolved value and the generated
    :mod:`server.env` module exposes it typed. Reading ``ENV`` here also means a
    process started without ``varlock run`` fails with varlock's explicit
    message instead of silently falling back to a default.
    """

    return Path(ENV.WEDGE_DB_PATH)
