#!/bin/sh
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

allow_unstamped=${WEDGE_ALLOW_UNSTAMPED:-0}
export WEDGE_ALLOW_UNSTAMPED="$allow_unstamped"

head=
if command -v git >/dev/null 2>&1; then
  head=$(git rev-parse --short HEAD 2>/dev/null || true)
fi

if [ -n "$head" ]; then
  stamp="$head $(date -u +%Y-%m-%dT%H:%M:%SZ)"
  echo "docker-build: stamping web build with '$stamp'" >&2
elif [ "$allow_unstamped" = "1" ]; then
  stamp=
  echo "docker-build: WARNING: no git checkout and WEDGE_ALLOW_UNSTAMPED=1 – building an unstamped image on purpose; the settings footer will show 'Build: unknown'." >&2
else
  echo "docker-build: WARNING: no git checkout – the web image cannot be stamped." >&2
  echo "docker-build: ERROR: refusing the build: unstamped images show 'Build: unknown' and stale precaches become indistinguishable. Run this script from a git checkout, or set WEDGE_ALLOW_UNSTAMPED=1 to build unstamped on purpose." >&2
  exit 1
fi

export WEDGE_BUILD_STAMP="$stamp"
docker compose build "$@"
