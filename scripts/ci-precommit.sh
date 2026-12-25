#!/usr/bin/env bash
# Run the same pre-commit suite as CI (from repo root).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

if [[ ! -d node_modules ]]; then
  npm ci
fi

uv sync --frozen --python 3.12
# Ensure commit + push hooks stay installed (prettier/eslint on both).
uv run --python 3.12 pre-commit install --hook-type pre-commit --hook-type pre-push
uv run --python 3.12 pre-commit run --all-files
uv run --python 3.12 pre-commit run --all-files --hook-stage pre-push
