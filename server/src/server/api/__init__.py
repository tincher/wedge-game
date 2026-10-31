from fastapi import FastAPI

from .config import get_db_path


def create_app() -> FastAPI:
    app = FastAPI(title="Wedge Game API")

    @app.get("/api/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    return app
