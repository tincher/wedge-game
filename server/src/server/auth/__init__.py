"""Authentication primitives for the user-scoped server (``multi-user-identity``).

The package owns everything between the HTTP layer and the storage layer:
resolved auth configuration, opaque tokens, magic-link delivery, WebAuthn
ceremonies and the per-IP verify rate limit. The API handlers in
:mod:`server.api.auth_routes` stay thin and only translate.
"""
