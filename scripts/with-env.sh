#!/usr/bin/env sh

set -eu

ENV_FILE="${1:-}"

if [ -z "$ENV_FILE" ]; then
  echo "Usage: sh scripts/with-env.sh <env-file> <command...>" >&2
  exit 1
fi

if [ ! -f "$ENV_FILE" ]; then
  echo "Environment file not found: $ENV_FILE" >&2
  exit 1
fi

# POSIX `.` searches PATH when its argument contains no slash. Make a
# repository-root filename explicit so `.env.local` is sourced from the
# current directory on shells whose PATH does not include `.`.
case "$ENV_FILE" in
  */*) ;;
  *) ENV_FILE="./$ENV_FILE" ;;
esac

shift

if [ "$#" -eq 0 ]; then
  echo "No command provided." >&2
  exit 1
fi

set -a
# shellcheck disable=SC1090
. "$ENV_FILE"
set +a

exec "$@"
