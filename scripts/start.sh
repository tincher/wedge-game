#!/bin/bash
# Build the Docker stack so the web image carries the commit it was built from.
#
# .dockerignore excludes .git, so the app build inside the container cannot read
# HEAD and would bake "Build: unknown" into the settings footer. This wrapper
# stamps the build with "<short HEAD> <UTC>" from the current checkout (also in
# detached HEAD) and passes it to docker compose as a build arg.
#
# A plain `docker compose build` now fails by design (app/Dockerfile calls
# scripts/check-build-stamp.sh). Without git this script cannot stamp either:
# it warns and stops unless WEDGE_ALLOW_UNSTAMPED=1 makes the unstamped
# deployment a deliberate choice.
set -eu
docker compose --env-file .env.local -f docker-compose.yml -f docker-compose.varlock.yml --profile tunnel up --force-recreate