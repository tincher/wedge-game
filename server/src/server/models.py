"""Pydantic models for the sync batch (``POST /api/sync``).

The field names match the app payload exactly (camelCase). The models validate
required fields and types; for an invalid record FastAPI answers with HTTP 422
and an error list before anything is stored.
"""

from __future__ import annotations

from pydantic import BaseModel, Field


class ClubPayload(BaseModel):
    id: str = Field(min_length=1)
    name: str
    minDistance: float
    maxDistance: float
    unit: str


class SessionPayload(BaseModel):
    id: str = Field(min_length=1)
    clubId: str
    clubName: str
    mode: str
    rangeMin: float
    rangeMax: float
    unit: str
    # From `session-tolerance`: mode, value (distance in toleranceUnit or
    # percent of the target) and unit are stored along with the session.
    toleranceMode: str
    tolerance: float
    toleranceUnit: str
    startedAt: str
    endedAt: str | None = None


class ShotPayload(BaseModel):
    id: str = Field(min_length=1)
    sessionId: str
    clubId: str
    clubName: str
    # A recording without an actual distance is invalid (→ 422).
    targetDistance: float
    actualDistance: float
    unit: str
    mode: str
    createdAt: str


class SyncBatch(BaseModel):
    clubs: list[ClubPayload] = Field(default_factory=list)
    sessions: list[SessionPayload] = Field(default_factory=list)
    shots: list[ShotPayload] = Field(default_factory=list)


class SyncAck(BaseModel):
    ackedClubIds: list[str]
    ackedSessionIds: list[str]
    ackedShotIds: list[str]


class ModelSummary(BaseModel):
    """One registry entry of ``GET /api/models`` (the model itself is downloaded
    per club via ``GET /api/model/{club_id}``)."""

    club_id: str
    club_name: str
    generated_at: str
    sample_count: int
