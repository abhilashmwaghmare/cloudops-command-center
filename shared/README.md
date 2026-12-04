# Shared Contracts & Libraries (`shared/`)

This directory holds cross-cutting contracts and reusable utility libraries used by microservices without violating service independence or data ownership:

- `service-catalog.json` — Machine-readable source of truth for all 10 microservices, ports, schemas, API prefixes, and infrastructure dependencies.
- `events-contract.json` — Canonical event envelope, Redis Pub/Sub channels, Kafka topic mappings, and WebSocket event names.
- `node/` (added in Phase 2) — Reusable TypeScript utilities for structured JSON logging (Pino + correlation IDs), PostgreSQL pool helper, Redis client, dual-mode Event Bus (Redis Pub/Sub + optional Kafka), Prometheus `prom-client` middleware, OpenTelemetry tracer setup, and error handling.
