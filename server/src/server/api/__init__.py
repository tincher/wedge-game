"""FastAPI application factory and HTTP endpoints.

The factory wires configuration, storage and the routes together. Handlers stay
thin: validation lives in the Pydantic models, SQL in :mod:`server.db`, CSV
serialization in :mod:`server.csv_export` and the restore snapshot in
:mod:`server.snapshot`. Authentication is resolved by
:func:`server.api.auth.require_user` and the auth endpoints live in
:mod:`server.api.auth_routes`.
"""

from __future__ import annotations

import logging
from collections.abc import Callable
from pathlib import Path

from fastapi import Depends, FastAPI, HTTPException, Query, Response, status

from server.auth.config import (
    AuthSettings,
    load_auth_settings,
    validate_auth_settings,
)
from server.auth.mail import smtp_sender
from server.auth.passkeys import CeremonyStore
from server.auth.rate_limit import VerifyRateLimiter
from server.csv_export import build_csv, export_file_name
from server.db import Storage
from server.messages import msg
from server.models import ModelSummary, SyncAck, SyncBatch
from server.snapshot import build_snapshot

from .auth import AuthenticatedUser, require_user
from .auth_routes import register_auth_routes
from .config import get_db_path

logger = logging.getLogger(__name__)


def create_app(
    storage: Storage | None = None,
    *,
    auth_settings: AuthSettings | None = None,
    email_sender: Callable[[str, str], None] | None = None,
    verify_limiter: VerifyRateLimiter | None = None,
    ceremonies: CeremonyStore | None = None,
) -> FastAPI:
    """Create the API app, optionally reusing existing state.

    ``auth_settings``, ``email_sender``, ``verify_limiter`` and ``ceremonies``
    are the seams for tests: the defaults read the resolved configuration and use
    the real SMTP relay, an in-process rate limiter and an in-process challenge
    store.
    """

    # Resolve the configuration eagerly so a missing varlock environment or an
    # incomplete `multi` configuration fails at startup with an explicit
    # message, not later during a request.
    db_path = get_db_path()
    settings = auth_settings if auth_settings is not None else load_auth_settings()
    validate_auth_settings(settings)

    store = storage if storage is not None else Storage(db_path)
    store.init_schema()

    app = FastAPI(title="Wedge Game API")
    app.state.storage = store
    app.state.auth_settings = settings
    app.state.email_sender = email_sender or smtp_sender(settings)
    app.state.verify_limiter = verify_limiter or VerifyRateLimiter(
        settings.verify_rate_limit
    )
    app.state.ceremonies = ceremonies or CeremonyStore()

    _register_health_route(app)
    _register_sync_route(app, store)
    _register_data_route(app, store)
    _register_export_route(app, store)
    _register_model_routes(app, store)
    register_auth_routes(app)
    return app


def _register_health_route(app: FastAPI) -> None:
    @app.get("/api/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}


def _register_sync_route(app: FastAPI, store: Storage) -> None:
    @app.post("/api/sync", response_model=SyncAck)
    def sync(batch: SyncBatch, user: AuthenticatedUser = Depends(require_user)) -> SyncAck:
        """Store one validated batch transactionally and ACK every sent ID.

        The batch is one transaction: validation errors (422) happen before
        this handler runs, and any storage error rolls the whole batch back.
        Re-sending the same records is idempotent because client-generated IDs
        are primary keys. Every record is attributed to the authenticated user
        (in ``single`` mode: the implicit user).
        """

        ack = store.store_batch(
            user_id=user.user_id,
            clubs=[club.model_dump() for club in batch.clubs],
            sessions=[session.model_dump() for session in batch.sessions],
            shots=[shot.model_dump() for shot in batch.shots],
        )
        return SyncAck(**ack)


def _register_data_route(app: FastAPI, store: Storage) -> None:
    @app.get("/api/data", response_model=SyncBatch)
    def data(user: AuthenticatedUser = Depends(require_user)) -> SyncBatch:
        """Return the authenticated user's complete data set as one snapshot.

        The snapshot uses the same shape the client sends to ``POST /api/sync``
        (clubs, sessions, shots), so the app can merge it by record ID. It is
        scoped by ``require_user`` exactly like sync and export: the shared
        secret resolves to the implicit user in ``single`` mode, a session token
        to its account in ``multi`` mode, and every rejection is a 401 without
        data. Only clubs/sessions/shots are returned – device settings stay
        local.
        """

        return SyncBatch(**build_snapshot(store, user.user_id))


def _register_export_route(app: FastAPI, store: Storage) -> None:
    @app.get("/api/export")
    def export_csv(
        session: str | None = Query(default=None),
        user: AuthenticatedUser = Depends(require_user),
    ) -> Response:
        """Export the authenticated user's shots as CSV in the shared schema.

        Without ``session`` every stored shot of the user is exported (sessions
        newest first); with a session ID only that session's shots. An unknown or
        foreign ID is a 404 – a known session without shots (like an empty
        database) yields a header-only file. Auth is the shared secret in
        ``single`` mode and a session token in ``multi`` mode, fail closed in
        both. The CSV and the 404 text are English regardless of
        ``Accept-Language``.
        """

        session_row = None
        if session is not None:
            session_row = store.get_session(session, user_id=user.user_id)
            if session_row is None:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail=msg("session_not_found", session=session),
                )

        csv_text = build_csv(store.export_shots(session, user_id=user.user_id))
        filename = export_file_name(session_row)

        return Response(
            content=csv_text,
            media_type="text/csv; charset=utf-8",
            headers={"Content-Disposition": f'attachment; filename="{filename}"'},
        )


def _register_model_routes(app: FastAPI, store: Storage) -> None:
    @app.get("/api/model/{club_id}", response_class=Response)
    def model(club_id: str, user: AuthenticatedUser = Depends(require_user)) -> Response:
        """Return the user's current model for ``club_id`` as stored JSON.

        The registry row is read per request and the file is read fresh from
        disk (no in-process cache), so a retrained model is served immediately
        without a server restart. A missing registry entry and a registry entry
        whose file vanished both answer 404 with the same English text; the
        second case is additionally logged as a warning. Another user's club id
        is simply unknown here (the registry lookup is user-scoped), so it
        answers 404 exactly like an untrained club.
        """

        entry = store.get_model(club_id, user_id=user.user_id)
        if entry is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=msg("model_not_found", club=club_id),
            )

        path = Path(entry["path"])
        try:
            content = path.read_text(encoding="utf-8")
        except OSError as error:
            logger.warning(
                "model file for club %s of user %s is unreadable: %s",
                club_id,
                user.user_id,
                error,
            )
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=msg("model_not_found", club=club_id),
            ) from error

        return Response(content=content, media_type="application/json")

    @app.get("/api/models", response_model=list[ModelSummary])
    def models(user: AuthenticatedUser = Depends(require_user)) -> list[ModelSummary]:
        """List the user's registered models (one entry per trained club).

        The overview is a projection of the registry, not of the files: a club
        appears as soon as its training registered a model and keeps exactly one
        entry (always the newest run). Only entries of the authenticated user are
        returned.
        """

        return [
            ModelSummary(
                club_id=entry["club_id"],
                club_name=entry["club_name"],
                generated_at=entry["generated_at"],
                sample_count=entry["sample_count"],
            )
            for entry in store.models_for_user(user.user_id)
        ]
