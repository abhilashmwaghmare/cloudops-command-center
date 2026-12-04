#!/usr/bin/env bash
set -euo pipefail

DB_URL="${DATABASE_URL:-postgresql://cloudops_admin:cloudops_local_dev_pw@localhost:5432/cloudops}"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
MIGRATIONS_DIR="${SCRIPT_DIR}/../migrations"
SEEDS_DIR="${SCRIPT_DIR}/../seeds"

echo "Applying PostgreSQL schema migrations..."
for file in "${MIGRATIONS_DIR}"/*.sql; do
  echo " -> $(basename "$file")"
  psql "$DB_URL" -v ON_ERROR_STOP=1 -f "$file"
done

if [[ "${SKIP_SEEDS:-false}" != "true" ]]; then
  echo "Applying seed data..."
  for file in "${SEEDS_DIR}"/*.sql; do
    echo " -> $(basename "$file")"
    psql "$DB_URL" -v ON_ERROR_STOP=1 -f "$file"
  done
fi

echo "Database migrations completed successfully."
