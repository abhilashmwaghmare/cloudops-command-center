# ADR-0001: 10 Independent Microservices with PostgreSQL Schema-per-Service Isolation

- **Status**: Accepted
- **Date**: 2026-12-04
- **Owners**: Principal Architecture & Data Platform Teams

## Context
CloudOps Command Center must demonstrate authentic microservices architecture, clear data ownership, and polyglot engineering (Node.js/TypeScript + Python FastAPI), while remaining runnable on a single student laptop (`LOCAL_MODE`) and a single cost-controlled AWS EC2 host (`AWS_MODE`).

## Decision
1. Split the platform into **10 independently buildable and deployable microservices** (`services/api-gateway` through `services/notification-service`), each with its own Dockerfile, package manifest, tests, health checks, and Prometheus `/metrics` endpoint.
2. Enforce **schema-per-service isolation** inside PostgreSQL 16 (`auth`, `users`, `monitoring`, `alerts`, `deployments`, `incidents`, `logs`, `analytics`, `notifications`). No service may write to another service's schema.
3. Implement a **dual-transport event bus**: Redis Pub/Sub runs by default for lightweight low-latency fan-out, while Apache Kafka activates cleanly via `KAFKA_ENABLED=true` and Docker Compose `--profile kafka`.

## Consequences
- **Positive**: Any microservice can later be migrated to a dedicated database cluster or Amazon EKS namespace without rewriting queries or breaking boundaries.
- **Trade-off**: Cross-service joins are replaced by UUID references, event propagation, and read-only analytics views in `analytics-service`.
