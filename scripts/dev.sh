#!/usr/bin/env bash
set -euo pipefail

ACTION="${1:-ps}"
SERVICE="${2:-}"

case "$ACTION" in
  up)      docker compose up -d --build ;;
  up-full) docker compose --profile kafka --profile observability up -d --build ;;
  down)    docker compose --profile kafka --profile observability down ;;
  ps)      docker compose ps ;;
  logs)    docker compose logs -f --tail=100 ${SERVICE} ;;
  restart) docker compose restart ${SERVICE} ;;
  smoke)   python3 scripts/smoke_test.py ;;
  *)       echo "Usage: $0 {up|up-full|down|ps|logs|restart|smoke} [service]" && exit 1 ;;
esac
