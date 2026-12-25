#!/usr/bin/env bash
# Grep secret values from a local env file and set them on GitHub via gh.
# Empty values are skipped (existing GitHub secrets are left unchanged).
#
# Usage:
#   scripts/sync-gh-secrets.sh KEY [KEY...]
#   scripts/sync-gh-secrets.sh --all
#   scripts/sync-gh-secrets.sh -f ~/.config/gh-secrets/common.env KEY
#   scripts/sync-gh-secrets.sh -R owner/repo --all
#
# Local values default to $GH_SECRETS_ENV_FILE or ~/.config/gh-secrets/common.env.
# Keys must be listed in .github/.env.example.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
EXAMPLE="$ROOT/.github/.env.example"
ENV_FILE="${GH_SECRETS_ENV_FILE:-$HOME/.config/gh-secrets/common.env}"
REPO_ARGS=()
KEYS=()
ALL=0

usage() {
  sed -n '2,12p' "$0" | sed 's/^# \{0,1\}//'
  exit "${1:-0}"
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    -h | --help) usage 0 ;;
    -f | --file)
      ENV_FILE="${2:?missing path after $1}"
      shift 2
      ;;
    -R | --repo)
      REPO_ARGS=(-R "${2:?missing repo after $1}")
      shift 2
      ;;
    --all)
      ALL=1
      shift
      ;;
    --)
      shift
      KEYS+=("$@")
      break
      ;;
    -*)
      echo "error: unknown option: $1" >&2
      usage 1
      ;;
    *)
      KEYS+=("$1")
      shift
      ;;
  esac
done

if [[ ! -f "$EXAMPLE" ]]; then
  echo "error: missing required $EXAMPLE" >&2
  exit 1
fi

if [[ ! -f "$ENV_FILE" ]]; then
  echo "error: local secrets file not found: $ENV_FILE" >&2
  echo "hint: copy keys from .github/.env.example and fill values, or pass -f PATH" >&2
  exit 1
fi

if [[ "$ALL" -eq 1 ]]; then
  mapfile -t KEYS < <(
    grep -E '^[A-Z][A-Z0-9_]*=' "$EXAMPLE" | cut -d= -f1 | sort -u
  )
fi

if [[ ${#KEYS[@]} -eq 0 ]]; then
  echo "error: pass KEY names or --all" >&2
  usage 1
fi

if ! command -v gh >/dev/null 2>&1; then
  echo "error: gh CLI not found" >&2
  exit 1
fi

lookup_value() {
  local key="$1"
  local line value
  line="$(grep -E "^${key}=" "$ENV_FILE" | tail -n1 || true)"
  if [[ -z "$line" ]]; then
    echo "error: ${key} not found in $ENV_FILE" >&2
    return 1
  fi
  value="${line#*=}"
  # Strip optional surrounding single/double quotes
  if [[ "$value" =~ ^\"(.*)\"$ ]]; then
    value="${BASH_REMATCH[1]}"
  elif [[ "$value" =~ ^\'(.*)\'$ ]]; then
    value="${BASH_REMATCH[1]}"
  fi
  printf '%s' "$value"
}

for key in "${KEYS[@]}"; do
  if ! grep -qE "^${key}=" "$EXAMPLE"; then
    echo "error: ${key} is not listed in .github/.env.example (required allowlist)" >&2
    exit 1
  fi

  value="$(lookup_value "$key")"
  if [[ -z "$value" ]]; then
    echo "skip ${key} (empty)"
    continue
  fi
  printf '%s' "$value" | gh secret set "$key" "${REPO_ARGS[@]}"
  echo "set ${key}"
done
