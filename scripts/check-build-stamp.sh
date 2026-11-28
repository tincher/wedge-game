#!/bin/sh
# Refuse an unstamped web image build unless that is a deliberate choice.
#
# The app build runs without .git (.dockerignore), so the only way the settings
# footer can name the deployed commit is WEDGE_BUILD_STAMP from
# scripts/docker-build.sh. An image built without it carries "Build: unknown",
# which makes a stale precache indistinguishable from the current build. This
# guard is the single source of that rule and its message: app/Dockerfile calls
# this script, and the tests below run it directly.
#
# Exit 0 with a stamp, or with WEDGE_ALLOW_UNSTAMPED=1 (warning).
# Exit 1 without a stamp and without that opt-in.
set -eu

stamp=${WEDGE_BUILD_STAMP:-}
# Trim leading/trailing whitespace; a blank stamp counts as missing.
stamp=$(printf '%s' "$stamp" | sed 's/^[[:space:]]*//; s/[[:space:]]*$//')

if [ -n "$stamp" ]; then
  exit 0
fi

if [ "${WEDGE_ALLOW_UNSTAMPED:-0}" = "1" ]; then
  echo "check-build-stamp: WARNING: building an unstamped image on purpose (WEDGE_ALLOW_UNSTAMPED=1); the settings footer will show 'Build: unknown', so a stale precache cannot be told apart from this build." >&2
  exit 0
fi

echo "check-build-stamp: ERROR: no build stamp: run 'sh scripts/docker-build.sh' instead of 'docker compose build', or set WEDGE_ALLOW_UNSTAMPED=1 to build an unstamped image on purpose." >&2
echo "check-build-stamp: without a stamp the settings footer shows 'Build: unknown': the deployed image cannot be traced to its commit, and stale precaches become indistinguishable from the current build." >&2
exit 1
