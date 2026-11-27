from fastapi import Depends, FastAPI

from server.db import Storage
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

    return app
