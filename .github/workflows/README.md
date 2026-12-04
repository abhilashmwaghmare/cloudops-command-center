# GitHub Actions CI/CD Workflows (`.github/workflows/`)

Will house:
- `ci.yml` — Lint, unit tests, integration tests, frontend build, Dockerfile validation, and dependency security scanning (runs without AWS credentials).
- `cd.yml` — Commit-SHA Docker builds, optional ECR push, EC2 deployment, health verification, smoke tests, and rollback support.

- **Implementation Phase**: Phase 10
