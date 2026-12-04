# Microservices Boundaries & API Contracts

Every one of the 10 microservices owns its source code, Dockerfile, database schema, environment contract, unit tests, structured logs, `/health`, `/ready`, and `/metrics` endpoints. No service writes directly to another service's PostgreSQL schema.

---

## Service 1: API Gateway (`services/api-gateway`, Port `8000`)
- **Responsibilities**: Single external HTTP/WS entry point, JWT access token verification, RBAC role forwarding (`x-user-id`, `x-user-role`, `x-user-email`), correlation ID injection (`x-request-id`), Redis-backed rate limiting, Zod request validation, security headers (Helmet), CORS, centralized error normalization, reverse proxy to Services 2–10.
- **Data Ownership**: Stateless (uses Redis for sliding-window rate limits and revoked-token lookup).
- **Routes**:
  - `GET /health`, `GET /ready`, `GET /metrics`
  - `/api/v1/auth/*` -> `auth-service:8001` (public login/register/refresh; protected logout/me)
  - `/api/v1/users/*`, `/api/v1/teams/*`, `/api/v1/roles/*` -> `user-service:8002`
  - `/api/v1/monitoring/*`, `/api/v1/services/*`, `/api/v1/simulator/*` -> `monitoring-service:8003`
  - `/api/v1/alerts/*`, `/api/v1/alert-rules/*` -> `alert-service:8004`
  - `/api/v1/deployments/*` -> `deployment-service:8005`
  - `/api/v1/incidents/*` -> `incident-service:8006`
  - `/api/v1/logs/*`, `/api/v1/audit-logs/*` -> `log-service:8007`
  - `/api/v1/analytics/*`, `/api/v1/reports/*` -> `analytics-service:8008`
  - `/api/v1/notifications/*`, `/socket.io/*` -> `notification-service:8009`

## Service 2: Authentication Service (`services/auth-service`, Port `8001`)
- **Responsibilities**: User credential registration, login, logout (token blacklisting in Redis), bcrypt password hashing (cost 12), JWT access (15m) & rotating refresh tokens (7d), role claim minting, token introspection/verification, auth audit events.
- **Data Ownership**: PostgreSQL schema `auth` (`credentials`, `refresh_tokens`, `auth_events`).
- **Key Endpoints**:
  - `POST /api/v1/auth/register`
  - `POST /api/v1/auth/login`
  - `POST /api/v1/auth/refresh`
  - `POST /api/v1/auth/logout`
  - `GET /api/v1/auth/me`
  - `POST /api/v1/auth/verify` (internal)
- **Events Produced**: `auth.user_registered`, `auth.login_succeeded`, `auth.login_failed`.

## Service 3: User Management Service (`services/user-service`, Port `8002`)
- **Responsibilities**: User profile CRUD, team directory and membership management, RBAC roles (`ADMIN`, `SRE_LEAD`, `DEVOPS_ENGINEER`, `INSTRUCTOR`, `VIEWER`), granular permission assignments, and per-user activity history.
- **Data Ownership**: PostgreSQL schema `users` (`profiles`, `roles`, `permissions`, `role_permissions`, `teams`, `team_members`, `activity_history`).
- **Key Endpoints**:
  - `GET/POST /api/v1/users`, `GET/PATCH/DELETE /api/v1/users/:id`
  - `GET /api/v1/users/:id/activity`
  - `GET/POST /api/v1/teams`, `PATCH/DELETE /api/v1/teams/:id`, `POST/DELETE /api/v1/teams/:id/members`
  - `GET/POST /api/v1/roles`, `GET /api/v1/roles/permissions`

## Service 4: Infrastructure Monitoring Service (`services/monitoring-service`, Port `8003`)
- **Responsibilities**: Registry of monitored microservices (10 core platform services + sample business workloads like `payment-service`), real-time Metrics Simulation Engine (`NORMAL`, `HIGH_CPU`, `HIGH_MEMORY`, `HIGH_LATENCY`, `SERVICE_FAILURE`, `RECOVERY`), Instructor Demo Control Panel API, live CPU/memory/disk/network/latency/error-rate collection, and opt-in AWS CloudWatch fetcher in `AWS_MODE`. Every metric includes `data_source` (`SIMULATED` or `AWS_CLOUDWATCH`).
- **Data Ownership**: PostgreSQL schema `monitoring` (`monitored_services`, `metric_snapshots`, `simulator_scenarios`).
- **Key Endpoints**:
  - `GET /api/v1/monitoring/overview`
  - `GET /api/v1/monitoring/metrics?serviceId=&window=`
  - `GET /api/v1/monitoring/aws-cloudwatch` (only active in `AWS_MODE` with `AWS_CLOUDWATCH_ENABLED=true`)
  - `GET /api/v1/services`, `GET /api/v1/services/:id`, `PATCH /api/v1/services/:id`
  - `GET /api/v1/simulator/status`, `POST /api/v1/simulator/scenario`, `POST /api/v1/simulator/reset`
- **Events Produced**: `metrics.ingested`, `service.health_changed`.

## Service 5: Alert Management Service (`services/alert-service`, Port `8004`)
- **Responsibilities**: Configurable alert threshold rules (CPU %, Memory %, Error Rate %, Latency ms, Service Down), real-time rule evaluation on incoming `metrics.ingested` events, alert deduplication, severity classification (`CRITICAL`, `WARNING`, `INFO`), acknowledgement, resolution, and notification triggering.
- **Data Ownership**: PostgreSQL schema `alerts` (`alert_rules`, `alerts`, `alert_events`).
- **Key Endpoints**:
  - `GET /api/v1/alerts`, `GET /api/v1/alerts/:id`
  - `POST /api/v1/alerts/:id/acknowledge`
  - `POST /api/v1/alerts/:id/resolve`
  - `GET/POST /api/v1/alert-rules`, `PATCH/DELETE /api/v1/alert-rules/:id`
- **Events Consumed**: `metrics.ingested`, `service.health_changed`.
- **Events Produced**: `alerts.triggered`, `alerts.acknowledged`, `alerts.resolved`.

## Service 6: Deployment Management Service (`services/deployment-service`, Port `8005`)
- **Responsibilities**: Track service releases, semantic versions, target environments (`dev`, `staging`, `production`), approval workflow (`PENDING_APPROVAL` -> `APPROVED` -> `DEPLOYING` -> `SUCCEEDED`/`FAILED`), rollback execution and audit trail.
- **Data Ownership**: PostgreSQL schema `deployments` (`deployments`, `deployment_approvals`, `deployment_events`).
- **Key Endpoints**:
  - `GET/POST /api/v1/deployments`
  - `GET /api/v1/deployments/:id`
  - `POST /api/v1/deployments/:id/approve`
  - `POST /api/v1/deployments/:id/reject`
  - `POST /api/v1/deployments/:id/rollback`
- **Events Produced**: `deployments.created`, `deployments.updated`, `deployments.rolled_back`.

## Service 7: Incident Management Service (`services/incident-service`, Port `8006`)
- **Responsibilities**: Full incident lifecycle (`OPEN` -> `INVESTIGATING` -> `MITIGATED` -> `RESOLVED` -> `POSTMORTEM`), severity/priority (`P1`–`P4`), owner & team assignment, linked alert/service references, chronological incident timeline, and resolution notes.
- **Data Ownership**: PostgreSQL schema `incidents` (`incidents`, `incident_timeline`, `incident_comments`).
- **Key Endpoints**:
  - `GET/POST /api/v1/incidents`
  - `GET/PATCH /api/v1/incidents/:id`
  - `POST /api/v1/incidents/:id/assign`
  - `POST /api/v1/incidents/:id/status`
  - `POST /api/v1/incidents/:id/timeline`
  - `POST /api/v1/incidents/:id/resolve`
- **Events Consumed**: `alerts.triggered` (optional auto-suggestion / linking).
- **Events Produced**: `incidents.created`, `incidents.updated`, `incidents.resolved`.

## Service 8: Log Management Service (`services/log-service`, Port `8007`)
- **Responsibilities**: Centralized ingestion and querying of structured application logs (`DEBUG`, `INFO`, `WARN`, `ERROR`, `FATAL`) and security/platform audit logs, full-text search, service filter, severity filter, time-range filter, and distributed `request_id`/`trace_id` correlation.
- **Data Ownership**: PostgreSQL schema `logs` (`application_logs`, `audit_logs`).
- **Key Endpoints**:
  - `GET/POST /api/v1/logs` (query by `service`, `level`, `requestId`, `search`, `from`, `to`, `limit`, `offset`)
  - `GET /api/v1/logs/stats`
  - `GET/POST /api/v1/audit-logs`
- **Events Consumed**: `logs.ingested`, `metrics.ingested`, `alerts.triggered`, `deployments.updated`, `incidents.updated`.

## Service 9: Analytics & Reporting Service (`services/analytics-service`, Port `8008` — Python FastAPI)
- **Responsibilities**: Cross-domain operational analytics computed in Python: service availability %, MTTR (Mean Time To Resolve), MTTA, deployment success rate, resource utilization percentiles (p50/p95/p99), API latency trends, downloadable JSON/CSV operational reports, and optional S3 archival in `AWS_MODE`.
- **Data Ownership**: PostgreSQL schema `analytics` (`report_snapshots`, `slo_targets`) plus read-only SQL aggregation views across operational tables.
- **Key Endpoints**:
  - `GET /api/v1/analytics/summary`
  - `GET /api/v1/analytics/availability`
  - `GET /api/v1/analytics/deployments`
  - `GET /api/v1/analytics/incidents`
  - `GET /api/v1/analytics/resources`
  - `GET /api/v1/analytics/api-performance`
  - `GET/POST /api/v1/reports`, `GET /api/v1/reports/:id/export`

## Service 10: Notification Service (`services/notification-service`, Port `8009`)
- **Responsibilities**: Real-time Socket.IO WebSocket server, event bus consumer (Redis Pub/Sub + optional Kafka), live dashboard broadcast (`metrics:update`, `alert:new`, `alert:updated`, `deployment:updated`, `incident:updated`, `activity:new`, `notification:new`), persistent in-app notification inbox, read/unread management, and pluggable email dispatcher (`mock` logger or `smtp`).
- **Data Ownership**: PostgreSQL schema `notifications` (`notifications`, `notification_preferences`, `email_deliveries`).
- **Key Endpoints**:
  - `GET /api/v1/notifications`
  - `PATCH /api/v1/notifications/:id/read`
  - `POST /api/v1/notifications/read-all`
  - `GET/PATCH /api/v1/notifications/preferences`
  - WebSocket `/socket.io` (JWT-authenticated handshake)
