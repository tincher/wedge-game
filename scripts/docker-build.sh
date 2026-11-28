#!/bin/sh
# Build the Docker stack so the web image carries the commit it was built from.
#
# .dockerignore excludes .git, so the app build inside the container cannot read
# HEAD and would bake "Build: unknown" into the settings footer. This wrapper
# stamps the build with "<short HEAD> <UTC>" from the current checkout (also in
# detached HEAD) and passes it to docker compose as a build arg.
#
# Without git the build still runs and shows "unknown"; the stamp must never
# break a deployment.
set -eu

head=
if command -v git >/dev/null 2>&1; then
  head=$(git rev-parse --short HEAD 2>/dev/null || true)
fi

if [ -n "$head" ]; then
  stamp="$head $(date -u +%Y-%m-%dT%H:%M:%SZ)"
  echo "docker-build: stamping web build with '$stamp'" >&2
else
  stamp=
  echo "docker-build: WARNING: no git checkout – the app will show 'Build: unknown' in the settings footer." >&2
fi

export WEDGE_BUILD_STAMP="$stamp"
docker compose build "$@"
