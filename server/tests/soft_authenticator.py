"""A software authenticator for the WebAuthn tests.

It produces real attestation/assertion structures (CBOR "none" attestation,
EC P-256 signature) bound to the test relying-party id and origin, so the passkey
endpoints are exercised through ``webauthn``'s real verification instead of a
mocked library.
"""

from __future__ import annotations

import hashlib
import json
import os

import cbor2
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.asymmetric import ec
from webauthn.helpers import bytes_to_base64url


class SoftAuthenticator:
    """One in-memory passkey bound to a relying party and origin."""

    def __init__(self, *, rp_id: str, origin: str, user_handle: bytes | None = None) -> None:
        self.rp_id = rp_id
        self.origin = origin
        self.private_key = ec.generate_private_key(ec.SECP256R1())
        self.credential_id = os.urandom(32)
        self.sign_count = 0
        self.user_handle = user_handle

    # -- browser side -------------------------------------------------------

    def register(self, options: dict) -> dict:
        """Answer ``navigator.credentials.create`` for the given options."""

        client_data = self._client_data("webauthn.create", options["challenge"])
        attested = (
            bytes(16)
            + len(self.credential_id).to_bytes(2, "big")
            + self.credential_id
            + cbor2.dumps(self._cose_key())
        )
        auth_data = self._auth_data(flags=0x41) + attested  # UP | AT
        attestation = cbor2.dumps(
            {"fmt": "none", "attStmt": {}, "authData": auth_data}
        )
        return self._credential(
            {
                "clientDataJSON": _b64(client_data),
                "attestationObject": _b64(attestation),
                "transports": ["internal"],
            }
        )

    def authenticate(self, options: dict) -> dict:
        """Answer ``navigator.credentials.get`` with a fresh assertion."""

        self.sign_count += 1
        client_data = self._client_data("webauthn.get", options["challenge"])
        auth_data = self._auth_data(flags=0x01)  # UP
        signature = self.private_key.sign(
            auth_data + hashlib.sha256(client_data).digest(),
            ec.ECDSA(hashes.SHA256()),
        )
        return self._credential(
            {
                "clientDataJSON": _b64(client_data),
                "authenticatorData": _b64(auth_data),
                "signature": _b64(signature),
                "userHandle": _b64(self.user_handle) if self.user_handle else None,
            }
        )

    # -- internals ----------------------------------------------------------

    def _credential(self, response: dict) -> dict:
        credential_id = _b64(self.credential_id)
        return {
            "id": credential_id,
            "rawId": credential_id,
            "type": "public-key",
            "response": response,
            "clientExtensionResults": {},
        }

    def _client_data(self, kind: str, challenge: str) -> bytes:
        return json.dumps(
            {
                "type": kind,
                "challenge": challenge,
                "origin": self.origin,
                "crossOrigin": False,
            },
            separators=(",", ":"),
        ).encode("utf-8")

    def _auth_data(self, *, flags: int) -> bytes:
        return (
            hashlib.sha256(self.rp_id.encode("utf-8")).digest()
            + bytes([flags])
            + self.sign_count.to_bytes(4, "big")
        )

    def _cose_key(self) -> dict:
        numbers = self.private_key.public_key().public_numbers()
        return {
            1: 2,  # kty: EC2
            3: -7,  # alg: ES256
            -1: 1,  # crv: P-256
            -2: numbers.x.to_bytes(32, "big"),
            -3: numbers.y.to_bytes(32, "big"),
        }


def _b64(value: bytes) -> str:
    return bytes_to_base64url(value)
