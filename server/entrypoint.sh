#!/bin/sh
# Gemeinsamer Startpunkt für beide Container-Modi:
#  - plain env (Default): uvicorn mit WEDGE_HOST/WEDGE_PORT, Env-Adapter setzt
#    den typisierten Env-Blot (siehe server.container_entrypoint).
#  - varlock-Override: `varlock run -- /usr/local/bin/wedge-server`; der Blob
#    kommt von varlock, der Launcher startet nur noch uvicorn.
set -eu

# The privacy notice identity is runtime configuration, not baked into the
# image. Refuse to start with missing/malformed WEDGE_LEGAL_* values (unless
# WEDGE_ALLOW_LEGAL_PLACEHOLDERS=1 deliberately serves the template); the
# guard lives in scripts/check-legal-config.sh and runs in both plain and
# varlock modes because varlock invokes this script after resolving the env.
/usr/local/bin/check-legal-config.sh

exec python -m server.container_entrypoint
