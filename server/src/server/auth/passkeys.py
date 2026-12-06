"""WebAuthn passkey ceremonies bound to the configured relying party.

Passkeys are the primary sign-in method; registration is optional at first
sign-in (a magic link alone signs in) and can be repeated later, so a user may
hold several credentials. The library (``webauthn``) does the cryptographic
verification; this module owns the ceremony lifecycle and the storage mapping:

- the challenge is generated here and kept server-side (never trusted from the
  client), one entry per started ceremony, valid for five minutes;
- registration and assertion are bound to ``WEDGE_AUTH_RP_ID`` and
  ``WEDGE_AUTH_ORIGIN``, so a credential only works on the configured origin;
- credential ids and public keys are stored base64url-encoded against the user.
"""

from __future__ import annotations

import json
import time
from collections.abc import Callable
from dataclasses import dataclass
from secrets import token_bytes, token_urlsafe
from typing import Any

from webauthn import (
    base64url_to_bytes,
    generate_authentication_options,
    generate_registration_options,
    options_to_json,
    verify_authentication_response,
    verify_registration_response,
)
from webauthn.helpers import bytes_to_base64url
from webauthn.helpers.exceptions import (
    InvalidAuthenticationResponse,
    InvalidRegistrationResponse,
)
from webauthn.helpers.structs import (
    AuthenticatorSelectionCriteria,
    PublicKeyCredentialDescriptor,
    ResidentKeyRequirement,
    UserVerificationRequirement,
)

from server.auth.config import AuthSettings
from server.auth.tokens import isoformat, now
from server.db import Storage

RP_NAME = "Wedge Game"
CHALLENGE_TTL_SECONDS = 5 * 60


class PasskeyError(RuntimeError):
    """A ceremony could not be started or verified; the caller rejects."""


class CeremonyError(PasskeyError):
    """The referenced ceremony is unknown, expired or of the wrong kind."""


@dataclass
class _Ceremony:
    challenge: bytes
    kind: str
    expires_at: float


class CeremonyStore:
    """In-process store of pending WebAuthn challenges (single use, 5 min)."""

    def __init__(
        self,
        *,
        ttl_seconds: float = CHALLENGE_TTL_SECONDS,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        self.ttl_seconds = ttl_seconds
        self._clock = clock
        self._pending: dict[str, _Ceremony] = {}

    def start(self, challenge: bytes, kind: str) -> str:
        ceremony_id = token_urlsafe(18)
        self._pending[ceremony_id] = _Ceremony(
            challenge=challenge,
            kind=kind,
            expires_at=self._clock() + self.ttl_seconds,
        )
        self._prune()
        return ceremony_id

    def take(self, ceremony_id: str, kind: str) -> bytes | None:
        """Consume a ceremony; ``None`` for unknown, expired or misused ids."""

        ceremony = self._pending.pop(ceremony_id, None)
        if ceremony is None or ceremony.kind != kind:
            return None
        if ceremony.expires_at <= self._clock():
            return None
        return ceremony.challenge

    def _prune(self) -> None:
        now_monotonic = self._clock()
        expired = [
            ceremony_id
            for ceremony_id, ceremony in self._pending.items()
            if ceremony.expires_at <= now_monotonic
        ]
        for ceremony_id in expired:
            self._pending.pop(ceremony_id, None)


# --- Registration (signed-in user adds a passkey) ---------------------------


def start_registration(
    store: Storage,
    settings: AuthSettings,
    *,
    user_id: str,
    email: str | None,
    ceremonies: CeremonyStore,
) -> dict[str, Any]:
    """PublicKeyCredentialCreationOptions for the signed-in account.

    The credential is asked for as a *discoverable* one (``residentKey:
    required``): only those are offered again when the sign-in starts without an
    email (the signed-out screen), which is the passkey-first flow. Without this
    request the browser may create a credential that only an explicit
    ``allowCredentials`` list can find, and the picker stays empty after
    sign-out.
    """

    challenge = _new_challenge()
    exclude = [
        PublicKeyCredentialDescriptor(id=base64url_to_bytes(row["credential_id"]))
        for row in store.credentials_for_user(user_id)
    ]
    options = generate_registration_options(
        rp_id=_rp_id(settings),
        rp_name=RP_NAME,
        user_id=user_id.encode("utf-8"),
        user_name=email or user_id,
        challenge=challenge,
        exclude_credentials=exclude or None,
        authenticator_selection=AuthenticatorSelectionCriteria(
            resident_key=ResidentKeyRequirement.REQUIRED,
            user_verification=UserVerificationRequirement.PREFERRED,
        ),
    )
    ceremony_id = ceremonies.start(challenge, "register")
    return {"ceremonyId": ceremony_id, "publicKey": json.loads(options_to_json(options))}


def finish_registration(
    store: Storage,
    settings: AuthSettings,
    *,
    user_id: str,
    ceremonies: CeremonyStore,
    ceremony_id: str,
    credential: dict[str, Any],
) -> None:
    """Verify the attestation and store the credential against the account."""

    challenge = ceremonies.take(ceremony_id, "register")
    if challenge is None:
        raise CeremonyError("unknown or expired registration ceremony")

    try:
        verified = verify_registration_response(
            credential=credential,
            expected_challenge=challenge,
            expected_rp_id=_rp_id(settings),
            expected_origin=_origin(settings),
        )
    except (InvalidRegistrationResponse, ValueError, KeyError) as error:
        raise PasskeyError(str(error)) from error

    stored = store.save_credential(
        credential_id=_encode(verified.credential_id),
        user_id=user_id,
        public_key=_encode(verified.credential_public_key),
        sign_count=verified.sign_count,
        transports=_transports(credential),
        created_at=isoformat(now()),
    )
    if not stored:
        raise PasskeyError("credential id belongs to another account")


# --- Assertion (passkey sign-in) --------------------------------------------


def start_assertion(
    store: Storage,
    settings: AuthSettings,
    *,
    ceremonies: CeremonyStore,
    email: str | None,
) -> dict[str, Any]:
    """PublicKeyCredentialRequestOptions for a passkey sign-in.

    ``email`` narrows the allowed credentials to that account. An unknown
    address yields the same empty list as no address at all (discoverable
    credentials), so the endpoint cannot be used to probe for accounts. The
    empty list is sent explicitly: WebKit asks for a security key instead of
    showing the passkey picker when ``allowCredentials`` is missing.
    """

    allowed: list[PublicKeyCredentialDescriptor] = []
    if email is not None:
        user = store.find_user_by_email(email)
        if user is not None:
            allowed = [
                PublicKeyCredentialDescriptor(id=base64url_to_bytes(row["credential_id"]))
                for row in store.credentials_for_user(user["id"])
            ]

    challenge = _new_challenge()
    options = generate_authentication_options(
        rp_id=_rp_id(settings),
        challenge=challenge,
        allow_credentials=allowed,
        user_verification=UserVerificationRequirement.PREFERRED,
    )
    ceremony_id = ceremonies.start(challenge, "assert")
    return {"ceremonyId": ceremony_id, "publicKey": json.loads(options_to_json(options))}


def finish_assertion(
    store: Storage,
    settings: AuthSettings,
    *,
    ceremonies: CeremonyStore,
    ceremony_id: str,
    credential: dict[str, Any],
) -> dict[str, Any]:
    """Verify one assertion and return the account it belongs to."""

    challenge = ceremonies.take(ceremony_id, "assert")
    if challenge is None:
        raise CeremonyError("unknown or expired assertion ceremony")

    credential_id = _credential_id(credential)
    stored = store.get_credential(credential_id)
    if stored is None:
        # Unknown credential: reject exactly like a failed verification.
        raise PasskeyError("unknown credential")

    try:
        verified = verify_authentication_response(
            credential=credential,
            expected_challenge=challenge,
            expected_rp_id=_rp_id(settings),
            expected_origin=_origin(settings),
            credential_public_key=base64url_to_bytes(stored["public_key"]),
            credential_current_sign_count=int(stored["sign_count"]),
        )
    except (InvalidAuthenticationResponse, ValueError, KeyError) as error:
        raise PasskeyError(str(error)) from error

    store.touch_credential(
        credential_id=credential_id,
        sign_count=verified.new_sign_count,
        used_at=isoformat(now()),
    )

    user = store.get_user(stored["user_id"])
    if user is None:
        raise PasskeyError("account of the credential is gone")

    # Signing in also triggers the one-time legacy claim (idempotent).
    if settings.legacy_user_email and user["email"] == settings.legacy_user_email:
        store.claim_implicit_rows(user["id"])

    return user


# --- Helpers ----------------------------------------------------------------


def _new_challenge() -> bytes:
    return token_bytes(32)


def _encode(value: bytes) -> str:
    return bytes_to_base64url(value)


def _credential_id(credential: dict[str, Any]) -> str:
    raw_id = credential.get("rawId") or credential.get("id")
    if not isinstance(raw_id, str) or not raw_id:
        raise PasskeyError("credential has no id")
    try:
        return _encode(base64url_to_bytes(raw_id))
    except (TypeError, ValueError) as error:
        raise PasskeyError("credential id is not base64url") from error


def _transports(credential: dict[str, Any]) -> str | None:
    response = credential.get("response")
    transports = response.get("transports") if isinstance(response, dict) else None
    if isinstance(transports, list) and transports:
        return ",".join(str(item) for item in transports)
    return None


def _rp_id(settings: AuthSettings) -> str:
    if not settings.rp_id:
        raise PasskeyError("WEDGE_AUTH_RP_ID is not configured")
    return settings.rp_id


def _origin(settings: AuthSettings) -> str:
    if not settings.origin:
        raise PasskeyError("WEDGE_AUTH_ORIGIN is not configured")
    return settings.origin
