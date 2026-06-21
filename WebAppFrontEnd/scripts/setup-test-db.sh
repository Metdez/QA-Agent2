#!/bin/sh
set -e

export $(grep -v '^#' .env.test | xargs)

DB_NAME="${DATABASE_URL##*/}"
createdb "$DB_NAME" 2>/dev/null && echo "Created database \"$DB_NAME\"" || echo "Database \"$DB_NAME\" already exists"

npx drizzle-kit push --force
