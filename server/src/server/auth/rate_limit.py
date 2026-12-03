"""Per-client rate limit for the magic-link verify endpoint.

``WEDGE_AUTH_VERIFY_RATE_LIMIT`` counts verify attempts per client IP within a
15-minute window; beyond the limit the endpoint answers HTTP 429 and issues no
session. The window lives in the process (one uvicorn process per container), so
a restart clears it – the magic-link codes themselves are in the database and
survive a restart.
"""

from __future__ import annotations

import time
from collections.abc import Callable

WINDOW_SECONDS = 15 * 60


class VerifyRateLimiter:
    """Sliding-window counter of verify attempts per client key."""

    def __init__(
        self,
        limit: int,
        *,
        window_seconds: float = WINDOW_SECONDS,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        self.limit = max(1, int(limit))
        self.window_seconds = window_seconds
        self._clock = clock
        self._attempts: dict[str, list[float]] = {}

    def allow(self, client: str) -> bool:
        """Record one attempt for ``client``; ``False`` when the limit is spent."""

        now = self._clock()
        attempts = [
            moment
            for moment in self._attempts.get(client, ())
            if now - moment < self.window_seconds
        ]
        if len(attempts) >= self.limit:
            self._attempts[client] = attempts
            return False
        attempts.append(now)
        self._attempts[client] = attempts
        return True
