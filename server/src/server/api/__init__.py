from fastapi import FastAPI

from .config import get_db_path


def create_app() -> FastAPI:
    # Resolve the configuration eagerly so a missing varlock environment fails
    # at startup with an explicit message, not later during a request.
    get_db_path()

    app = FastAPI(title="Wedge Game API")

    @app.get("/api/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    return app
