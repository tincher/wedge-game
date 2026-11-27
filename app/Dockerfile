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
RUN npm run build

# --- Runtime: nur Caddy + dist, kein Node -----------------------------------
FROM caddy:2.10-alpine AS runtime

COPY app/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/dist /srv

EXPOSE 80
