"""Auth endpoints: mode discovery, magic link, logout and passkeys.

The routes are deliberately thin: validation lives in the Pydantic models, the
token/code logic in :mod:`server.auth.tokens`, delivery in
:mod:`server.auth.mail` and the SQL in :mod:`server.db`.

Fail-closed and non-enumerable by design (``server-localization``): every
rejection is an English message from :mod:`server.messages`, identical for every
request regardless of ``Accept-Language``, and the magic-link request answers the
same for a new, an already-registered and a registration-disabled email. A code
is never returned in a response body – only the email carries it.
"""

from __future__ import annotations

import logging

from fastapi import APIRouter, Depends, FastAPI, HTTPException, Request, Response, status
from pydantic import BaseModel, Field

from server.auth.config import (
    AuthSettings,
    effective_auth_settings,
    normalize_email,
)
from server.auth.mail import MailDeliveryError
from server.auth.passkeys import (
    CeremonyError,
    PasskeyError,
    finish_assertion,
    finish_registration,
    start_assertion,
    start_registration,
)
from server.auth.rate_limit import VerifyRateLimiter
from server.auth.tokens import (
    bearer_token,
    consume_magic_link_code,
    initiate_magic_link,
    issue_session,
    resolve_session,
    revoke_session,
)
from server.db import Storage
from server.messages import msg

from .auth import AuthenticatedUser, require_user, unauthorized

logger = logging.getLogger(__name__)


class MagicLinkRequest(BaseModel):
    email: str = Field(min_length=1)


class VerifyRequest(BaseModel):
    code: str = Field(min_length=1)


class RegistrationCredentialRequest(BaseModel):
    ceremonyId: str = Field(min_length=1)
    credential: dict


class AssertionStartRequest(BaseModel):
    email: str | None = None


class AssertionFinishRequest(BaseModel):
    ceremonyId: str = Field(min_length=1)
    credential: dict


def register_auth_routes(app: FastAPI) -> None:
    """Attach the ``/api/auth`` routes to ``app``."""

    router = APIRouter(prefix="/api/auth", tags=["auth"])
    _register_mode_route(router)
    _register_magic_link_routes(router)
    _register_logout_route(router)
    _register_passkey_routes(router)
    app.include_router(router)


# --- Mode discovery ---------------------------------------------------------


def _register_mode_route(router: APIRouter) -> None:
    @router.get("/mode")
    def auth_mode(request: Request) -> dict[str, str]:
        """Public: the app reads this to render the secret field or sign-in."""

        settings: AuthSettings = request.app.state.auth_settings
        return {"authMode": settings.mode}


# --- Magic link -------------------------------------------------------------


def _register_magic_link_routes(router: APIRouter) -> None:
    @router.post("/magic-link", status_code=status.HTTP_202_ACCEPTED)
    def request_magic_link(
        payload: MagicLinkRequest, request: Request
    ) -> dict[str, str]:
        """Request a sign-in link; the answer never reveals whether the email exists.

        The link is sent only when delivery is allowed (known account or open
        registration). A registration-disabled unknown address quietly gets the
        same response and no email.
        """

        settings = _multi_settings(request)
        email = _require_email(payload.email)
        store: Storage = request.app.state.storage

        # Checked before the account lookup: a misconfigured server must answer
        # the same for every address instead of leaking which ones exist.
        if settings.smtp is None:
            raise _service_unavailable(msg("auth_smtp_not_configured"))

        known = store.find_user_by_email(email) is not None
        if known or settings.allow_registration:
            link = initiate_magic_link(
                store, email=email, base_url=_magic_link_base(settings)
            )
            try:
                request.app.state.email_sender(email, link)
            except MailDeliveryError as error:
                # The client always gets the same English text, but an operator
                # needs the cause: without this line a 503 is undiagnosable. The
                # relay's answer (exception type and message) never carries the
                # credentials, so it is safe to log; the link/code is not.
                cause = error.__cause__ or error
                logger.warning(
                    "magic-link delivery via %s:%s failed: %s: %s",
                    settings.smtp.host,
                    settings.smtp.port,
                    type(cause).__name__,
                    cause,
                )
                raise _service_unavailable(msg("auth_magic_link_failed")) from None

        return {"status": "accepted"}

    @router.post("/verify")
    def verify_magic_link(payload: VerifyRequest, request: Request) -> dict:
        """Exchange a magic-link code for a session; the code is single-use.

        Failures are identical for an unknown, an already used and an expired
        code. The rate limit is checked first so a blocked attempt never burns a
        valid code.
        """

        settings = _multi_settings(request)
        limiter: VerifyRateLimiter = request.app.state.verify_limiter
        if not limiter.allow(_client_ip(request)):
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail=msg("auth_rate_limited"),
            )

        store: Storage = request.app.state.storage
        row = consume_magic_link_code(store, payload.code.strip())
        if row is None:
            raise unauthorized(msg("auth_link_invalid"))

        user, _created = store.get_or_create_user(
            row["email"], legacy_email=settings.legacy_user_email
        )
        token, expires_at = issue_session(
            store, user["id"], ttl_days=settings.token_ttl_days
        )
        return {
            "token": token,
            "expiresAt": expires_at,
            "user": {"id": user["id"], "email": user["email"]},
        }


# --- Sign-out ---------------------------------------------------------------


def _register_logout_route(router: APIRouter) -> None:
    @router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
    def logout(request: Request) -> Response:
        """Revoke the presented session token (sign-out)."""

        _multi_settings(request)
        token = bearer_token(request.headers.get("Authorization"))
        if token is None:
            raise unauthorized(msg("auth_token_missing"))

        store: Storage = request.app.state.storage
        if resolve_session(store, token) is None:
            raise unauthorized(msg("auth_token_invalid"))
        revoke_session(store, token)
        return Response(status_code=status.HTTP_204_NO_CONTENT)


# --- Passkeys (WebAuthn) ----------------------------------------------------


def _register_passkey_routes(router: APIRouter) -> None:
    @router.post("/passkey/register/options")
    def passkey_register_options(
        request: Request, user: AuthenticatedUser = Depends(require_user)
    ) -> dict:
        """Start registering a passkey for the signed-in account."""

        settings = _multi_settings(request)
        return start_registration(
            request.app.state.storage,
            settings,
            user_id=user.user_id,
            email=user.email,
            ceremonies=request.app.state.ceremonies,
        )

    @router.post("/passkey/register/verify", status_code=status.HTTP_201_CREATED)
    def passkey_register_verify(
        payload: RegistrationCredentialRequest,
        request: Request,
        user: AuthenticatedUser = Depends(require_user),
    ) -> dict[str, str]:
        """Finish the registration ceremony and store the credential."""

        settings = _multi_settings(request)
        try:
            finish_registration(
                request.app.state.storage,
                settings,
                user_id=user.user_id,
                ceremonies=request.app.state.ceremonies,
                ceremony_id=payload.ceremonyId,
                credential=payload.credential,
            )
        except CeremonyError:
            raise unauthorized(msg("auth_passkey_ceremony_invalid")) from None
        except PasskeyError:
            raise unauthorized(msg("auth_passkey_registration_failed")) from None
        return {"status": "registered"}

    @router.post("/passkey/assert/options")
    def passkey_assert_options(
        payload: AssertionStartRequest, request: Request
    ) -> dict:
        """Start a passkey sign-in (optionally narrowed to one email's passkeys)."""

        settings = _multi_settings(request)
        return start_assertion(
            request.app.state.storage,
            settings,
            ceremonies=request.app.state.ceremonies,
            email=normalize_email(payload.email),
        )

    @router.post("/passkey/assert/verify")
    def passkey_assert_verify(
        payload: AssertionFinishRequest, request: Request
    ) -> dict:
        """Finish the assertion and issue a session for the credential's account."""

        settings = _multi_settings(request)
        store: Storage = request.app.state.storage
        try:
            user = finish_assertion(
                store,
                settings,
                ceremonies=request.app.state.ceremonies,
                ceremony_id=payload.ceremonyId,
                credential=payload.credential,
            )
        except CeremonyError:
            raise unauthorized(msg("auth_passkey_ceremony_invalid")) from None
        except PasskeyError:
            raise unauthorized(msg("auth_passkey_invalid")) from None

        token, expires_at = issue_session(
            store, user["id"], ttl_days=settings.token_ttl_days
        )
        return {
            "token": token,
            "expiresAt": expires_at,
            "user": {"id": user["id"], "email": user["email"]},
        }


# --- Helpers ----------------------------------------------------------------


def _multi_settings(request: Request) -> AuthSettings:
    settings: AuthSettings = request.app.state.auth_settings
    if not settings.is_multi:
        # Accounts do not exist in single mode; the app never calls these.
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=msg("auth_mode_not_multi"),
        )
    return effective_auth_settings(settings, request.headers.get("host"))


def _require_email(raw: str) -> str:
    email = normalize_email(raw)
    if email is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=msg("auth_email_invalid"),
        )
    return email


def _magic_link_base(settings: AuthSettings) -> str:
    return settings.magic_link_url or ""


def _client_ip(request: Request) -> str:
    return request.client.host if request.client else "unknown"


def _service_unavailable(detail: str) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=detail
    )
