# syntax=docker/dockerfile:1
#
# Build-Kontext ist das Repo-Root (siehe docker-compose.yml), damit eine
# gemeinsame .dockerignore für App und Server gilt.
#
# Das varlock-Binary stammt aus dem versionierten offiziellen Image und ist
# gegen musl gelinkt – deshalb läuft auch der Server auf Alpine.

# --- varlock-Binary für den optionalen varlock-Modus ------------------------
FROM ghcr.io/dmno-dev/varlock:1.25.0 AS varlock

# --- Build-Stage: Python-Abhängigkeiten ------------------------------------
FROM ghcr.io/astral-sh/uv:python3.13-alpine AS build

ENV UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy

WORKDIR /app

# Nur Abhängigkeiten installieren (Projekt selbst kommt per PYTHONPATH aus
# server/src, damit ein im varlock-Modus regeneriertes env.py auch greift).
COPY server/pyproject.toml server/uv.lock ./
RUN uv sync --frozen --no-dev --no-install-project

# --- Runtime: schlank, ohne Node, mit varlock und Volume-Verzeichnis --------
FROM python:3.13-alpine AS runtime

RUN apk add --no-cache ca-certificates libstdc++ \
    && addgroup -S wedge \
    && adduser -S -G wedge -h /app wedge \
    && mkdir -p /data \
    && chown wedge:wedge /data /app

COPY --from=varlock /usr/local/bin/varlock /usr/local/bin/varlock
COPY --chown=wedge:wedge --from=build /app/.venv /app/.venv
COPY --chown=wedge:wedge server/src /app/server/src
COPY server/entrypoint.sh /usr/local/bin/wedge-server
# Startup guard for the runtime privacy-notice identity (see
# scripts/check-legal-config.sh and server/entrypoint.sh).
COPY scripts/check-legal-config.sh /usr/local/bin/check-legal-config.sh
RUN chmod +x /usr/local/bin/varlock /usr/local/bin/wedge-server \
    /usr/local/bin/check-legal-config.sh

ENV PATH="/app/.venv/bin:${PATH}" \
    PYTHONPATH="/app/server/src" \
    PYTHONUNBUFFERED=1 \
    HOME="/app"

WORKDIR /app
USER wedge

EXPOSE 8000
ENTRYPOINT ["/usr/local/bin/wedge-server"]
