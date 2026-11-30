from fastapi import Depends, FastAPI, HTTPException, Query, Request, Response, status

from server.csv_export import build_csv, export_file_name
from server.db import Storage
from server.messages import msg, request_lang
from server.models import SyncAck, SyncBatch

from .auth import require_sync_secret
from .config import get_db_path


def create_app(storage: Storage | None = None) -> FastAPI:
    # Resolve the configuration eagerly so a missing varlock environment fails
    # at startup with an explicit message, not later during a request.
    db_path = get_db_path()
    store = storage if storage is not None else Storage(db_path)
    store.init_schema()

    app = FastAPI(title="Wedge Game API")
    app.state.storage = store

    @app.get("/api/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    @app.post("/api/sync", response_model=SyncAck, dependencies=[Depends(require_sync_secret)])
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

    @app.get("/api/export", dependencies=[Depends(require_sync_secret)])
    def export_csv(request: Request, session: str | None = Query(default=None)) -> Response:
        """Export stored shots as CSV in the shared app/server schema.

        Without ``session`` every stored shot is exported (sessions newest
        first); with a session ID only that session's shots. An unknown ID is a
        404 – a known session without shots (like an empty database) yields a
        header-only file. Auth is the shared sync secret, fail closed. The CSV
        itself stays English (shared schema); only the 404 text follows
        ``Accept-Language``.
        """

        session_row = None
        if session is not None:
            session_row = store.get_session(session)
            if session_row is None:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail=msg("session_not_found", request_lang(request), session=session),
                )

        csv_text = build_csv(store.export_shots(session))
        filename = export_file_name(session_row)

        return Response(
            content=csv_text,
            media_type="text/csv; charset=utf-8",
            headers={"Content-Disposition": f'attachment; filename="{filename}"'},
        )

    return app
