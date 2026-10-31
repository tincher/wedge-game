import os
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[3]
DEFAULT_DB_PATH = PROJECT_ROOT / "data" / "wedge.db"


def get_db_path() -> Path:
    raw = os.environ.get("WEDGE_DB_PATH")
    if raw:
        return Path(raw)
    return DEFAULT_DB_PATH
