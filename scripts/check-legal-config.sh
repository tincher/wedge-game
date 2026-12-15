#!/bin/sh
# Refuse a container web build without the privacy notice identity.
#
# The repository is public and self-hosters run their own instances, so the
# controller's name, postal address, contact email and notice date are build
# args (WEDGE_LEGAL_*, usually via the gitignored .env) instead of committed
# catalog values. A production image must not silently ship the placeholder
# template as its published privacy notice: this guard is the single source of
# that rule and its message. app/Dockerfile calls it; app/vite.config.js bakes
# the values into the bundle.
#
# Exit 0 with complete, valid values, or with
# WEDGE_ALLOW_LEGAL_PLACEHOLDERS=1 (warning). Exit 1 otherwise.
set -eu

trim() {
  printf '%s' "${1:-}" | sed 's/^[[:space:]]*//; s/[[:space:]]*$//'
}

name=$(trim "${WEDGE_LEGAL_NAME:-}")
street=$(trim "${WEDGE_LEGAL_STREET:-}")
postal_code=$(trim "${WEDGE_LEGAL_POSTAL_CODE:-}")
city=$(trim "${WEDGE_LEGAL_CITY:-}")
country=$(trim "${WEDGE_LEGAL_COUNTRY:-}")
email=$(trim "${WEDGE_LEGAL_EMAIL:-}")
updated=$(trim "${WEDGE_LEGAL_UPDATED:-}")

missing=""
invalid=""

[ -n "$name" ] || missing="$missing WEDGE_LEGAL_NAME"
[ -n "$street" ] || missing="$missing WEDGE_LEGAL_STREET"
[ -n "$postal_code" ] || missing="$missing WEDGE_LEGAL_POSTAL_CODE"
[ -n "$city" ] || missing="$missing WEDGE_LEGAL_CITY"
[ -n "$country" ] || missing="$missing WEDGE_LEGAL_COUNTRY"
[ -n "$email" ] || missing="$missing WEDGE_LEGAL_EMAIL"
[ -n "$updated" ] || missing="$missing WEDGE_LEGAL_UPDATED"

if [ -n "$country" ]; then
  case "$country" in
    [A-Za-z][A-Za-z]) ;;
    *) invalid="$invalid WEDGE_LEGAL_COUNTRY" ;;
  esac
fi

if [ -n "$email" ]; then
  case "$email" in
    *@*.*) ;;
    *) invalid="$invalid WEDGE_LEGAL_EMAIL" ;;
  esac
  case "$email" in
    *[[:space:]]*) invalid="$invalid WEDGE_LEGAL_EMAIL" ;;
  esac
fi

if [ -n "$updated" ]; then
  case "$updated" in
    [0-9][0-9][0-9][0-9]-0[1-9]|[0-9][0-9][0-9][0-9]-1[0-2]) ;;
    *) invalid="$invalid WEDGE_LEGAL_UPDATED" ;;
  esac
fi

if [ -z "$missing" ] && [ -z "$invalid" ]; then
  exit 0
fi

if [ "${WEDGE_ALLOW_LEGAL_PLACEHOLDERS:-0}" = "1" ]; then
  echo "check-legal-config: WARNING: building with an incomplete privacy notice identity on purpose (WEDGE_ALLOW_LEGAL_PLACEHOLDERS=1); the published notice will show [PLATZHALTER: …] / [PLACEHOLDER: …] markers." >&2
  exit 0
fi

echo "check-legal-config: ERROR: incomplete privacy notice identity; the build refuses to publish placeholder markers." >&2
[ -z "$missing" ] || echo "check-legal-config: missing:$missing" >&2
[ -z "$invalid" ] || echo "check-legal-config: invalid:$invalid (WEDGE_LEGAL_COUNTRY: ISO 3166-1 alpha-2, WEDGE_LEGAL_EMAIL: address with @ and domain, WEDGE_LEGAL_UPDATED: YYYY-MM)" >&2
echo "check-legal-config: set the WEDGE_LEGAL_* values in the gitignored .env (see README, 'Privacy notice'), or set WEDGE_ALLOW_LEGAL_PLACEHOLDERS=1 to publish the template on purpose." >&2
exit 1
