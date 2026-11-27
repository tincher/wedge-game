#!/bin/sh
# Installiert die versionierten Git-Hooks in das gemeinsame Git-Verzeichnis.
#
# Git-Hooks werden nicht über das Repository synchronisiert. Der Hook liegt im
# gemeinsamen Git-Verzeichnis (git-common-dir) und gilt daher für master und
# alle Worktrees - eine Installation wirkt auf jede Session.
set -eu

script_dir=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
repo_root=$(CDPATH= cd -- "$script_dir/.." && pwd)
template="$script_dir/git-hooks/pre-commit"

if [ ! -f "$template" ]; then
  printf 'Fehler: Hook-Template fehlt: %s\n' "$template" >&2
  exit 1
fi

git_dir=$(git -C "$repo_root" rev-parse --git-common-dir)
case "$git_dir" in
  /*) ;;
  *) git_dir="$repo_root/$git_dir" ;;
esac

target="$git_dir/hooks/pre-commit"
mkdir -p "$git_dir/hooks"

if [ -f "$target" ] && cmp -s "$template" "$target"; then
  printf 'Hook ist bereits aktuell: %s\n' "$target"
  exit 0
fi

if [ -e "$target" ]; then
  printf 'Ersetze vorhandenen Hook: %s\n' "$target"
fi

cp "$template" "$target"
chmod +x "$target"

printf 'Installiert: %s\n' "$target"
printf 'Hinweis: Der Hook gilt im gemeinsamen Git-Verzeichnis für alle Worktrees.\n'
