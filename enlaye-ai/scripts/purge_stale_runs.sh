#!/bin/bash
# Purge stale processing runs from the enlaye-ai database.
#
# Designed to be called via for-envs.zsh (which sets NEON_PROJECT_ID,
# NEON_BRANCH, ENV). Can also be run standalone with DATABASE_URL set.
#
# Usage (via for-envs.zsh):
#   ../enlaye-iac/scripts/for-envs.zsh ppd -- ./scripts/purge_stale_runs.sh
#   ../enlaye-iac/scripts/for-envs.zsh all -- ./scripts/purge_stale_runs.sh --dry-run
#
# Usage (standalone):
#   DATABASE_URL=postgresql://... ./scripts/purge_stale_runs.sh [--dry-run]

set -uo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"

# Resolve DATABASE_URL via neonctl if not already set
if [[ -z "${DATABASE_URL:-}" ]]; then
  if [[ -z "${NEON_PROJECT_ID:-}" ]]; then
    echo "error: DATABASE_URL or NEON_PROJECT_ID must be set" >&2
    exit 1
  fi

  echo "Fetching connection string for project=${NEON_PROJECT_ID} branch=${NEON_BRANCH:-main} ..."
  DATABASE_URL=$(neonctl connection-string \
    --project-id "$NEON_PROJECT_ID" \
    --branch "${NEON_BRANCH:-main}" \
    --role-name "enlaye-ai" \
    --database-name "enlaye-ai" \
    2>/dev/null)

  if [[ -z "$DATABASE_URL" ]]; then
    echo "error: neonctl returned an empty connection string" >&2
    exit 1
  fi
fi

export DATABASE_URL

echo "Running purge_stale_runs on ${ENV:-standalone} ..."
uv run --package enlaye-core python "$SCRIPT_DIR/purge_stale_runs.py" "$@"
