#!/bin/sh
# Push the two images built by scripts/docker-build.sh to Docker Hub.
#
# Contract: the caller has exported DOCKERHUB_NAMESPACE (the Docker Hub account
# or org the images are published to), has run `sh scripts/docker-build.sh`
# and is logged in to Docker Hub (`docker login`; the CI workflow does all
# three). This script never builds – the stamped image that was built is
# exactly what lands in the registry, so the settings footer and the image tag
# name the same commit.
#
# Tags per run: the 7-character short commit SHA and `latest`, pushed in two
# phases – first both SHA tags, then both `latest` tags. A partial failure
# therefore never leaves `latest` on a digest whose SHA tag is missing, and
# web/server never become a mixed pair on the same tag.
#
# Namespace: DOCKERHUB_NAMESPACE is REQUIRED and has no literal default – a
# misconfigured CI variable must fail here instead of publishing into an
# unforeseen account. IMAGE_WEB/IMAGE_SERVER override the full names. The
# namespace is build/CI-only and deliberately not declared in .env.schema (see
# openspec/changes/docker-hub-publishing/design.md, decision 7).
set -eu

namespace=${DOCKERHUB_NAMESPACE:-}
if [ -z "$namespace" ]; then
  echo "docker-push: ERROR: DOCKERHUB_NAMESPACE is not set – refusing to publish into an unforeseen Docker Hub account." >&2
  echo "docker-push: set the variable where CI reads it: Gitea Org/User Settings -> Actions -> Variables, or GitHub Settings -> Secrets and variables -> Actions -> Variables." >&2
  exit 1
fi

image_web=${IMAGE_WEB:-"$namespace/wedge-game-web"}
image_server=${IMAGE_SERVER:-"$namespace/wedge-game-server"}

if ! command -v git >/dev/null 2>&1; then
  echo "docker-push: ERROR: no git checkout – the commit tag cannot be resolved." >&2
  echo "docker-push: published images always carry the short SHA so a running container can be traced to its commit; unlike docker-build.sh there is no WEDGE_ALLOW_UNSTAMPED-style opt-out for publishing. Run this script from a git checkout." >&2
  exit 1
fi

# Fixed length on purpose: plain --short silently lengthens on ambiguous
# prefixes, which would make the tag unpredictable for docs and rollbacks.
sha=$(git rev-parse --short=7 HEAD 2>/dev/null || true)
if [ -z "$sha" ]; then
  echo "docker-push: ERROR: 'git rev-parse --short=7 HEAD' returned nothing – not a git checkout?" >&2
  exit 1
fi

for local_image in wedge-game-web:local wedge-game-server:local; do
  if ! docker image inspect "$local_image" >/dev/null 2>&1; then
    echo "docker-push: ERROR: local image '$local_image' is missing – run 'sh scripts/docker-build.sh' first." >&2
    exit 1
  fi
done

echo "docker-push: publishing commit $sha as $image_web and $image_server" >&2

# Phase 1: the SHA tags. Phase 2 only starts when both are in the registry.
docker tag wedge-game-web:local "$image_web:$sha"
docker push "$image_web:$sha"
docker tag wedge-game-server:local "$image_server:$sha"
docker push "$image_server:$sha"

# Phase 2: `latest` only after both SHA tags exist.
docker tag wedge-game-web:local "$image_web:latest"
docker push "$image_web:latest"
docker tag wedge-game-server:local "$image_server:latest"
docker push "$image_server:latest"

echo "docker-push: pushed $image_web:$sha, $image_server:$sha, then both :latest tags" >&2
