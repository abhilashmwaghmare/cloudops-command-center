# Real-World Enterprise Repository Standards — How Companies Structure CloudOps Platforms

This document explains *why* modern product engineering companies (Datadog, Stripe, Netflix, AWS-scale SaaS teams) organize repositories using the exact folder and file structure implemented in **CloudOps Command Center**.

---

## 1. Monorepo with Clear Domain Ownership (`CODEOWNERS`)

Real companies keep tightly coordinated microservices, shared contracts, IaC, and observability configs in a structured monorepo (or aligned polyrepos) governed by **`.github/CODEOWNERS`**:
- **Frontend Team** owns `frontend/`
- **Platform Security / IAM Team** owns `services/api-gateway/`, `services/auth-service/`, `services/user-service/`
- **SRE / Observability Team** owns `services/monitoring-service/`, `services/alert-service/`, `services/incident-service/`, `services/log-service/`, `monitoring/`, and `docs/runbooks/`
- **DevOps / Platform Engineering Team** owns `infrastructure/`, `.github/workflows/`, `Jenkinsfile`, and `docker-compose*.yml`
- **Data / Release Teams** own `database/`, `services/deployment-service/`, and `services/analytics-service/`

---

## 2. Clean / Layered Architecture Inside Every Microservice

Every Node.js/TypeScript microservice (`services/<service>/`) follows the exact same predictable layout so any engineer can switch teams and be productive in minutes:

```text
services/<service-name>/
├── Dockerfile               # Multi-stage build, non-root runtime user, HEALTHCHECK
├── .dockerignore            # Keeps build context minimal and secret-free
├── .env.example             # Explicit service-level environment contract
├── package.json             # Pinned dependencies & standardized scripts
├── tsconfig.json            # Strict TypeScript compilation config
├── README.md                # Bounded context, endpoints, events, owned schema
├── src/
│   ├── config/env.ts        # Fail-fast Zod environment parsing at startup
│   ├── routes/              # HTTP route definitions (health + domain endpoints)
│   ├── controllers/         # HTTP request parsing, Zod validation, response shaping
│   ├── services/            # Pure business logic & event publishing
│   ├── repositories/        # PostgreSQL SQL queries scoped strictly to owned schema
│   ├── app.ts               # Express app wiring (Helmet, CORS, metrics, routes, errors)
│   └── server.ts            # Process bootstrap, DB/Redis connect, graceful SIGTERM shutdown
└── tests/                   # Isolated unit tests
```

And the polyglot Python FastAPI microservice (`services/analytics-service/`) mirrors the same enterprise layering:
```text
services/analytics-service/
├── Dockerfile
├── requirements.txt         # Pinned Python versions
├── pyproject.toml           # Pytest & linter settings
├── .env.example
├── app/
│   ├── core/                # config.py, logging.py, metrics.py
│   ├── schemas/             # Pydantic v2 request/response DTOs
│   ├── repositories/        # Read-only SQL analytics queries
│   ├── services/            # SLO, MTTR, availability & report engines
│   ├── api/v1/              # health.py, analytics.py, reports.py, router.py
│   └── main.py              # FastAPI app factory & lifespan hooks
└── tests/
```

---

## 3. Feature-Sliced Frontend (`frontend/src/`)

Instead of dumping 100 files into flat `components/` and `pages/` folders, enterprise React teams group code by business feature:
- `src/app/` — App bootstrap, router, theme & auth providers
- `src/components/ui/` — Reusable design-system primitives (Button, Card, Badge, Table, Modal, Toast)
- `src/components/layout/` — Persistent Enterprise AppShell, Sidebar, Topbar, Notification Drawer
- `src/features/<domain>/` — Self-contained domain pages, charts, hooks, and API calls for all 13 screens
- `src/lib/` — Centralized Axios/Fetch API client (with JWT refresh interceptor) and Socket.IO singleton

---

## 4. Separation of Infrastructure, Observability, Docs & Governance

| Directory | Enterprise Purpose |
|-----------|--------------------|
| `shared/` | Machine-readable contracts (`service-catalog.json`, `events-contract.json`) + shared platform SDK (`shared/node/`) |
| `database/` | Versioned, idempotent SQL migrations (`migrations/`), classroom/dev seeds (`seeds/`), and schema verification scripts |
| `infrastructure/docker/` | Production overrides (`docker-compose.aws.yml`) & Nginx edge proxy configs |
| `infrastructure/kubernetes/` | Raw K8s manifests separated by concern (`configmaps/`, `data/`, `services/`, `ingress/`, `hpa/`) |
| `infrastructure/helm/` | Parameterized Helm chart with environment value overrides (`values-dev.yaml`, `values-prod.yaml`) |
| `infrastructure/terraform/` | Reusable `modules/` + opt-in `optional/` modules + environment roots (`environments/dev/`) |
| `monitoring/` | Version-controlled Observability-as-Code (Prometheus scrape/alert rules, Alertmanager, Loki, OpenTelemetry, Grafana JSON dashboards) |
| `docs/adr/` | **Architecture Decision Records** documenting *why* key technical choices were made |
| `docs/runbooks/` | **SRE On-Call Runbooks** for incident triage and recovery |
| `docs/deployment/` | Dedicated step-by-step deployment guides per platform (Docker, Terraform, EC2, Jenkins, GitHub Actions, K8s, ECS/ArgoCD) |
| `docs/training/` | Structured 10-day hands-on engineering curriculum |
| `scripts/` | Cross-platform operational automation (`dev.ps1`, `dev.sh`, `smoke_test.py`, `deploy_ec2.sh`, `rollback_ec2.sh`) |
