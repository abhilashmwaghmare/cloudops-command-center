# Contributing Guidelines — CloudOps Command Center

## Branching Model (Trunk-Based with Short-Lived Feature Branches)
- `main` — Always deployable, protected by required CI checks and `CODEOWNERS` reviews.
- `feat/<service>-<short-desc>` — New features (e.g., `feat/alert-service-deduplication`).
- `fix/<service>-<short-desc>` — Bug fixes.
- `ops/<area>-<short-desc>` — Infrastructure, Terraform, Helm, or CI/CD updates.

## Commit Convention (Conventional Commits)
Format: `<type>(<scope>): <imperative summary>`
- `feat(monitoring-service): add high-latency simulation scenario`
- `fix(api-gateway): forward x-request-id header on proxy retries`
- `ops(terraform): restrict ssh security group rule to single CIDR`
- `docs(training): add day 5 kubernetes troubleshooting lab`

## Service Ownership Rules
1. Never write SQL queries that mutate tables outside your microservice's own PostgreSQL schema.
2. Every new API route requires Zod/Pydantic validation, unit tests, and OpenAPI/API doc updates.
3. Every change must pass `make verify` and the CI workflow before merging.
