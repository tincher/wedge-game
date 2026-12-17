"""FastAPI application factory and HTTP endpoints.

The factory wires configuration, storage and the routes together. Handlers stay
thin: validation lives in the Pydantic models, SQL in :mod:`server.db`, CSV
serialization in :mod:`server.csv_export` and the restore snapshot in
:mod:`server.snapshot`. Authentication is resolved by
:func:`server.api.auth.require_user` and the auth endpoints live in
:mod:`server.api.auth_routes`.
"""

from __future__ import annotations

from collections.abc import Callable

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
from server.legal_config import load_legal_config, normalize_legal_config
from server.messages import msg
from server.models import SyncAck, SyncBatch
from server.snapshot import build_snapshot

from .auth import AuthenticatedUser, require_user
from .auth_routes import register_auth_routes
from .config import get_db_path


def create_app(
    storage: Storage | None = None,
    *,
    auth_settings: AuthSettings | None = None,
    email_sender: Callable[[str, str, str | None], None] | None = None,
    verify_limiter: VerifyRateLimiter | None = None,
    ceremonies: CeremonyStore | None = None,
    legal_config: dict[str, str] | None = None,
) -> FastAPI:
    """Create the API app, optionally reusing existing state.

    ``auth_settings``, ``email_sender``, ``verify_limiter``, ``ceremonies`` and
    ``legal_config`` are the seams for tests: the defaults read the resolved
    configuration and use the real SMTP relay, an in-process rate limiter, an
    in-process challenge store and the runtime privacy-notice identity.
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
    app.state.legal_config = (
        normalize_legal_config(legal_config)
        if legal_config is not None
        else load_legal_config()
    )

    _register_health_route(app)
    _register_legal_config_route(app)
    _register_sync_route(app, store)
    _register_data_route(app, store)
    _register_export_route(app, store)
    register_auth_routes(app)
    return app


def _register_health_route(app: FastAPI) -> None:
    @app.get("/api/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}


def _register_legal_config_route(app: FastAPI) -> None:
    @app.get("/api/legal-config")
    def legal_config(response: Response) -> dict[str, str]:
        """Public runtime identity for the in-app privacy notice.

        The controller identity is published in the notice itself, so no
        authentication is needed; the response is marked ``no-store`` so the
        app's explicit boot fetch sees configuration changes without a rebuild.
        The app caches the values locally for offline use.
        """

        response.headers["Cache-Control"] = "no-store"
        return app.state.legal_config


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
