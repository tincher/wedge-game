"""Pydantic-Modelle für den Sync-Batch (``POST /api/sync``).

Die Feldnamen entsprechen exakt dem App-Payload (camelCase). Die Modelle
validieren Pflichtfelder und Typen; bei einem ungültigen Datensatz antwortet
FastAPI mit HTTP 422 und einer Fehlerliste, bevor irgendetwas gespeichert wird.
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
    # Aus `session-tolerance`: Modus, Wert (Distanz in toleranceUnit oder
    # Prozent vom Ziel) und Einheit werden mitgespeichert.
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
    # Eine Aufzeichnung ohne Ist-Distanz ist ungültig (→ 422).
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
