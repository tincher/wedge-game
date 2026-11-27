#!/bin/sh
# Gemeinsamer Startpunkt für beide Container-Modi:
#  - plain env (Default): uvicorn mit WEDGE_HOST/WEDGE_PORT, Env-Adapter setzt
#    den typisierten Env-Blot (siehe server.container_entrypoint).
#  - varlock-Override: `varlock run -- /usr/local/bin/wedge-server`; der Blob
#    kommt von varlock, der Launcher startet nur noch uvicorn.
set -eu
exec python -m server.container_entrypoint
