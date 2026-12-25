#!/bin/sh
# Start/query/stop the ephemeral Cloudflare Quick Tunnel for phone tests.
#
# `up` builds the stamped images (unless --no-build), replaces any existing
# cloudflared-dev container (keeping web and server), starts web, server and
# cloudflared-dev under the compose profile `dev-tunnel`, waits for the random
# https://<name>.trycloudflare.com URL in the fresh cloudflared-dev logs and
# prints just that URL. `url` re-prints the newest URL from the logs; `stop`
# stops only cloudflared-dev, leaving web and server running.
#
# Before building, `up` checks the gitignored root .env for a multi-mode auth
# setup without SMTP relay settings and warns early (server startup would abort
# anyway). Values from .env are never printed.
set -eu

script_dir=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
repo_root=$(dirname -- "$script_dir")
cd "$repo_root"

profile_args="--profile dev-tunnel"

usage() {
  cat >&2 <<'EOF'
Usage: sh scripts/dev-tunnel.sh <command> [options]

Commands:
  up [--no-build]  Build the stamped images (unless --no-build), recreate
                   cloudflared-dev, start web, server and cloudflared-dev
                   with the dev-tunnel profile, wait for the quick-tunnel
                   URL and print it.
  url              Print the newest https://<name>.trycloudflare.com URL from
                   the cloudflared-dev logs.
  stop             Stop only cloudflared-dev (web and server keep running).
EOF
}

# Read a single key from the root .env without sourcing it and without ever
# echoing other values. Handles an optional `export ` prefix, surrounding
# single/double quotes, CRLF line endings and whitespace around the value.
env_value() {
  key=$1
  [ -f .env ] || return 0
  awk -v key="$key" -v sq="'" '
    {
      line = $0
      sub(/\r$/, "", line)
      sub(/^[[:space:]]+/, "", line)
      if (line ~ /^export[[:space:]]+/) {
        sub(/^export[[:space:]]+/, "", line)
      }
      eq = index(line, "=")
      if (eq == 0) next
      k = substr(line, 1, eq - 1)
      sub(/[[:space:]]+$/, "", k)
      if (k != key) next
      v = substr(line, eq + 1)
      sub(/^[[:space:]]+/, "", v)
      sub(/[[:space:]]+$/, "", v)
      if (length(v) >= 2) {
        first = substr(v, 1, 1)
        last = substr(v, length(v), 1)
        if ((first == "\"" && last == "\"") || (first == sq && last == sq)) {
          v = substr(v, 2, length(v) - 2)
        }
      }
      val = v
    }
    END { if (val != "") print val }
  ' .env
}

warn_missing_smtp() {
  [ -f .env ] || return 0
  auth_mode=$(env_value WEDGE_AUTH_MODE)
  if [ "$auth_mode" != "multi" ]; then
    return 0
  fi
  missing=
  if [ -z "$(env_value WEDGE_SMTP_HOST)" ]; then
    missing="WEDGE_SMTP_HOST"
  fi
  if [ -z "$(env_value WEDGE_SMTP_FROM)" ]; then
    missing="${missing:+$missing }WEDGE_SMTP_FROM"
  fi
  if [ -n "$missing" ]; then
    echo "dev-tunnel: WARNING: WEDGE_AUTH_MODE=multi is set in .env, but $missing is missing or empty." >&2
    echo "dev-tunnel: WARNING: multi-mode startup will fail without usable SMTP relay settings in .env; set $missing before testing." >&2
  fi
}

tunnel_url() {
  docker compose $profile_args logs cloudflared-dev 2>&1 \
    | grep -Eo 'https://[A-Za-z0-9-]+\.trycloudflare\.com' \
    | tail -n 1 || true
}

print_tunnel_url() {
  url=$(tunnel_url)
  if [ -z "$url" ]; then
    echo "dev-tunnel: ERROR: no https://<name>.trycloudflare.com URL in the cloudflared-dev logs yet." >&2
    echo "dev-tunnel: inspect the logs with: docker compose $profile_args logs cloudflared-dev" >&2
    return 1
  fi
  printf '%s\n' "$url"
}

wait_for_tunnel_url() {
  attempt=0
  while [ "$attempt" -lt 60 ]; do
    url=$(tunnel_url)
    if [ -n "$url" ]; then
      printf '%s\n' "$url"
      return 0
    fi
    attempt=$((attempt + 1))
    sleep 1
  done
  echo "dev-tunnel: ERROR: timed out after 60 s waiting for the trycloudflare URL." >&2
  echo "dev-tunnel: inspect the logs with: docker compose $profile_args logs cloudflared-dev" >&2
  return 1
}

cmd_up() {
  no_build=0
  for arg in "$@"; do
    case "$arg" in
      --no-build) no_build=1 ;;
      *)
        echo "dev-tunnel: ERROR: unknown option for up: $arg" >&2
        usage
        exit 2
        ;;
    esac
  done

  warn_missing_smtp

  if [ "$no_build" -eq 0 ]; then
    sh scripts/docker-build.sh
  else
    echo "dev-tunnel: skipping image build (--no-build)" >&2
  fi

  # Recreate only cloudflared-dev so its logs start empty and never contain a
  # stale URL from an earlier quick tunnel; web and server stay untouched.
  if [ -n "$(docker compose $profile_args ps -aq cloudflared-dev)" ]; then
    docker compose $profile_args rm -sf cloudflared-dev
  fi

  docker compose $profile_args up -d
  echo "dev-tunnel: waiting for the quick-tunnel URL ..." >&2
  wait_for_tunnel_url
}

case "${1:-}" in
  up)
    shift
    cmd_up "$@"
    ;;
  url)
    shift
    if [ "$#" -ne 0 ]; then
      usage
      exit 2
    fi
    print_tunnel_url
    ;;
  stop)
    shift
    if [ "$#" -ne 0 ]; then
      usage
      exit 2
    fi
    docker compose $profile_args stop cloudflared-dev
    ;;
  *)
    usage
    exit 2
    ;;
esac
