"""FastAPI application factory and HTTP endpoints.

The factory wires configuration, storage and the routes together. Handlers stay
thin: validation lives in the Pydantic models, SQL in :mod:`server.db` and CSV
serialization in :mod:`server.csv_export`.
"""

from fastapi import Depends, FastAPI, HTTPException, Query, Response, status

from server.csv_export import build_csv, export_file_name
from server.db import Storage
from server.messages import msg
from server.models import SyncAck, SyncBatch

from .auth import require_sync_secret
from .config import get_db_path


def create_app(storage: Storage | None = None) -> FastAPI:
    """Create the API app, optionally reusing an existing storage instance."""

    # Resolve the configuration eagerly so a missing varlock environment fails
    # at startup with an explicit message, not later during a request.
    db_path = get_db_path()
    store = storage if storage is not None else Storage(db_path)
    store.init_schema()

    app = FastAPI(title="Wedge Game API")
    app.state.storage = store

    _register_health_route(app)
    _register_sync_route(app, store)
    _register_export_route(app, store)
    return app


def _register_health_route(app: FastAPI) -> None:
    @app.get("/api/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}


def _register_sync_route(app: FastAPI, store: Storage) -> None:
    @app.post(
        "/api/sync",
        response_model=SyncAck,
        dependencies=[Depends(require_sync_secret)],
    )
    def sync(batch: SyncBatch) -> SyncAck:
        """Store one validated batch transactionally and ACK every sent ID.

        The batch is one transaction: validation errors (422) happen before
        this handler runs, and any storage error rolls the whole batch back.
        Re-sending the same records is idempotent because client-generated IDs
        are primary keys.
        """

        ack = store.store_batch(
            clubs=[club.model_dump() for club in batch.clubs],
            sessions=[session.model_dump() for session in batch.sessions],
            shots=[shot.model_dump() for shot in batch.shots],
        )
        return SyncAck(**ack)


def _register_export_route(app: FastAPI, store: Storage) -> None:
    @app.get("/api/export", dependencies=[Depends(require_sync_secret)])
    def export_csv(session: str | None = Query(default=None)) -> Response:
        """Export stored shots as CSV in the shared app/server schema.

        Without ``session`` every stored shot is exported (sessions newest
        first); with a session ID only that session's shots. An unknown ID is a
        404 – a known session without shots (like an empty database) yields a
        header-only file. Auth is the shared sync secret, fail closed. The CSV
        and the 404 text are English regardless of ``Accept-Language``.
        """

        session_row = None
        if session is not None:
            session_row = store.get_session(session)
            if session_row is None:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail=msg("session_not_found", session=session),
                )

        csv_text = build_csv(store.export_shots(session))
        filename = export_file_name(session_row)

        return Response(
            content=csv_text,
            media_type="text/csv; charset=utf-8",
            headers={"Content-Disposition": f'attachment; filename="{filename}"'},
        )
