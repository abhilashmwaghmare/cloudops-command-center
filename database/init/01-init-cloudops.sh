#!/usr/bin/env bash
set -euo pipefail

echo "[cloudops-db-init] Running ordered PostgreSQL schema migrations..."
for file in /docker-entrypoint-initdb.d/migrations/*.sql; do
  if [ -f "$file" ]; then
    echo " -> Applying migration $(basename "$file")"
    psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" -f "$file"
  fi
done

echo "[cloudops-db-init] Applying idempotent seed data..."
for file in /docker-entrypoint-initdb.d/seeds/*.sql; do
  if [ -f "$file" ]; then
    echo " -> Applying seed $(basename "$file")"
    psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" -f "$file"
  fi
done

echo "[cloudops-db-init] Database initialization complete."
