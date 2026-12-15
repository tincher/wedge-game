# syntax=docker/dockerfile:1
#
# Build-Kontext ist das Repo-Root (siehe docker-compose.yml), damit eine
# gemeinsame .dockerignore für App und Server gilt.

# --- Build-Stage: PWA produzieren -------------------------------------------
FROM node:22-alpine AS build

WORKDIR /app

# Der Build pinnt die browserslist-Ziele selbst (app/vite.config.js); ohne
# diese Env-Variable würde browserslist im Container im Dateisystem nach
# Konfigurationen suchen. Identisch zum npm-Script "build".
ENV BROWSERSLIST=">= 0.5%, last 2 versions, not dead"

COPY app/package.json app/package-lock.json ./
RUN npm ci

COPY app/ ./

# Build-Stempel: der Build-Kontext enthält kein .git (.dockerignore), deshalb
# kann vite.config.js den HEAD nicht selbst lesen. scripts/docker-build.sh
# reicht "<HEAD> <UTC>" als Build-Arg herein. Ohne Stempel bricht der Build ab
# (Footer "Build: unknown" wäre nicht mehr vom aktuellen Build zu
# unterscheiden); WEDGE_ALLOW_UNSTAMPED=1 erlaubt ihn bewusst.
ARG WEDGE_BUILD_STAMP=""
ARG WEDGE_ALLOW_UNSTAMPED="0"
ENV WEDGE_BUILD_STAMP=${WEDGE_BUILD_STAMP}
ENV WEDGE_ALLOW_UNSTAMPED=${WEDGE_ALLOW_UNSTAMPED}

# Guard-Logik und Meldung liegen in scripts/check-build-stamp.sh (eine Quelle,
# direkt testbar); das Skript bricht den Build bei fehlendem Stempel ab.
COPY scripts/check-build-stamp.sh /usr/local/bin/check-build-stamp.sh
RUN sh /usr/local/bin/check-build-stamp.sh

# Verantwortlichen-Angaben der Datenschutzerklärung: Das Repo ist öffentlich
# und wird von Selbsthostern betrieben, deshalb kommen Name, Anschrift,
# Kontakt-E-Mail und Stand der Erklärung als Build-Args aus der gitignorierten
# .env, nie aus dem committeten Katalog. Ohne vollständige Werte bricht der
# Build ab, damit kein Image mit Platzhaltern veröffentlicht wird (außer
# WEDGE_ALLOW_LEGAL_PLACEHOLDERS=1 als bewusste Ausnahme).
ARG WEDGE_LEGAL_NAME=""
ARG WEDGE_LEGAL_STREET=""
ARG WEDGE_LEGAL_POSTAL_CODE=""
ARG WEDGE_LEGAL_CITY=""
ARG WEDGE_LEGAL_COUNTRY=""
ARG WEDGE_LEGAL_EMAIL=""
ARG WEDGE_LEGAL_UPDATED=""
ARG WEDGE_ALLOW_LEGAL_PLACEHOLDERS="0"
ENV WEDGE_LEGAL_NAME=${WEDGE_LEGAL_NAME} \
    WEDGE_LEGAL_STREET=${WEDGE_LEGAL_STREET} \
    WEDGE_LEGAL_POSTAL_CODE=${WEDGE_LEGAL_POSTAL_CODE} \
    WEDGE_LEGAL_CITY=${WEDGE_LEGAL_CITY} \
    WEDGE_LEGAL_COUNTRY=${WEDGE_LEGAL_COUNTRY} \
    WEDGE_LEGAL_EMAIL=${WEDGE_LEGAL_EMAIL} \
    WEDGE_LEGAL_UPDATED=${WEDGE_LEGAL_UPDATED} \
    WEDGE_ALLOW_LEGAL_PLACEHOLDERS=${WEDGE_ALLOW_LEGAL_PLACEHOLDERS}

# Guard-Logik und Meldung liegen in scripts/check-legal-config.sh (eine Quelle,
# direkt testbar); das Skript bricht den Build bei fehlenden/ungültigen Werten ab.
COPY scripts/check-legal-config.sh /usr/local/bin/check-legal-config.sh
RUN sh /usr/local/bin/check-legal-config.sh

RUN npm run build

# --- Runtime: nur Caddy + dist, kein Node -----------------------------------
FROM caddy:2.10-alpine AS runtime

COPY app/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/dist /srv

EXPOSE 80
