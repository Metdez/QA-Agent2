#!/bin/zsh
# Run database migrations against one Neon environment using the neondb_owner role.
# Must be run via scripts/for-envs.zsh (which exports all required variables).
#
# Usage
#   for-envs.zsh ppd -- ./scripts/migrate.zsh
#   for-envs.zsh prd-us,prd-ca,prd-eu -- ./scripts/migrate.zsh
#
# Requires: neonctl, npm

set -e

PROFILE="${AWS_PROFILE:?Run via for-envs.zsh or set AWS_PROFILE}"
NEON_ORG="${NEON_ORG_ID:?Run via for-envs.zsh}"
NEON_PROJECT="${NEON_PROJECT_ID:?Run via for-envs.zsh}"
NEON_BRANCH="${NEON_BRANCH:?Run via for-envs.zsh}"

echo "Fetching owner connection string for $PROFILE (project=$NEON_PROJECT, branch=$NEON_BRANCH)..."

DATABASE_URL="$(neonctl connection-string \
  --project-id "$NEON_PROJECT" \
  --branch "$NEON_BRANCH" \
  --database-name enlaye-app \
  --role-name neondb_owner \
  --org-id "$NEON_ORG")"

echo "Running migrations..."
DATABASE_URL="$DATABASE_URL" npm run db:migrate

echo "Migrations complete for $PROFILE."
