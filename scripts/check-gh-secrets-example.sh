#!/usr/bin/env bash
# Fail if any secrets.* used in workflows is missing from .github/.env.example.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
EXAMPLE="$ROOT/.github/.env.example"
WORKFLOWS="$ROOT/.github/workflows"

if [[ ! -f "$EXAMPLE" ]]; then
  echo "error: missing required $EXAMPLE" >&2
  exit 1
fi

if [[ ! -d "$WORKFLOWS" ]]; then
  echo "error: missing $WORKFLOWS" >&2
  exit 1
fi

mapfile -t used < <(
  grep -RhoE 'secrets\.[A-Z][A-Z0-9_]*' "$WORKFLOWS" \
    | sed 's/^secrets\.//' \
    | grep -vE '^(GITHUB_TOKEN)$' \
    | sort -u
)

missing=0
for key in "${used[@]:-}"; do
  [[ -z "$key" ]] && continue
  if ! grep -qE "^${key}=" "$EXAMPLE"; then
    echo "error: secrets.${key} used in workflows but missing from .github/.env.example" >&2
    missing=1
  fi
done

if [[ "$missing" -ne 0 ]]; then
  exit 1
fi

echo "ok: all workflow secrets.* keys are listed in .github/.env.example"
