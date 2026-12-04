#!/usr/bin/env bash
set -euo pipefail

TARGET_REF="${1:-main}"
echo "[deploy_ec2] Deploying CloudOps Command Center ref: ${TARGET_REF}"

git fetch origin
git checkout "${TARGET_REF}" || git pull origin main

docker compose -f docker-compose.yml -f infrastructure/docker/docker-compose.aws.yml up -d --build --remove-orphans
python3 scripts/smoke_test.py --base-url http://127.0.0.1:8000
echo "[deploy_ec2] Deployment verified successfully."
