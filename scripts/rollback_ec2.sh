#!/usr/bin/env bash
set -euo pipefail

ROLLBACK_REF="${1:?Usage: ./scripts/rollback_ec2.sh <PREVIOUS_COMMIT_SHA>}"
echo "[rollback_ec2] Rolling back CloudOps Command Center to: ${ROLLBACK_REF}"

git fetch origin
git checkout "${ROLLBACK_REF}"
docker compose -f docker-compose.yml -f infrastructure/docker/docker-compose.aws.yml up -d --build --remove-orphans
python3 scripts/smoke_test.py --base-url http://127.0.0.1:8000
echo "[rollback_ec2] Rollback completed and verified."
