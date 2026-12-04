# Database Design — CloudOps Command Center

## 1. Data Ownership & Schema Isolation Strategy

In local and training AWS deployments, a single **PostgreSQL 16** cluster hosts **9 isolated schemas**—one per stateful domain microservice (API Gateway is stateless). Each microservice only performs `INSERT`/`UPDATE`/`DELETE` inside its own schema. Cross-service entity references use stable UUIDs (`user_id`, `service_id`, `alert_id`, `request_id`) rather than cross-schema write coupling, allowing any service to be split onto its own dedicated PostgreSQL instance in production without schema refactoring.

| Schema | Owning Service | Tables |
|--------|----------------|--------|
| `auth` | `auth-service` | `credentials`, `refresh_tokens`, `auth_events` |
| `users` | `user-service` | `profiles`, `roles`, `permissions`, `role_permissions`, `teams`, `team_members`, `activity_history` |
| `monitoring` | `monitoring-service` | `monitored_services`, `metric_snapshots`, `simulator_state` |
| `alerts` | `alert-service` | `alert_rules`, `alerts`, `alert_events` |
| `deployments` | `deployment-service` | `deployments`, `deployment_approvals`, `deployment_events` |
| `incidents` | `incident-service` | `incidents`, `incident_timeline`, `incident_notes` |
| `logs` | `log-service` | `application_logs`, `audit_logs` |
| `analytics` | `analytics-service` | `report_snapshots`, `slo_targets` |
| `notifications` | `notification-service` | `notifications`, `notification_preferences`, `email_deliveries` |

## 2. Entity-Relationship Overview

```mermaid
erDiagram
    AUTH_CREDENTIALS ||--o{ AUTH_REFRESH_TOKENS : "has"
    USERS_ROLES ||--o{ USERS_ROLE_PERMISSIONS : "grants"
    USERS_PERMISSIONS ||--o{ USERS_ROLE_PERMISSIONS : "mapped"
    USERS_ROLES ||--o{ USERS_PROFILES : "assigned_to"
    USERS_TEAMS ||--o{ USERS_TEAM_MEMBERS : "contains"
    USERS_PROFILES ||--o{ USERS_TEAM_MEMBERS : "joins"
    USERS_PROFILES ||--o{ USERS_ACTIVITY_HISTORY : "records"

    MON_SERVICES ||--o{ MON_METRIC_SNAPSHOTS : "emits"
    ALERT_RULES ||--o{ ALERTS : "triggers"
    ALERTS ||--o{ ALERT_EVENTS : "tracks"
    DEPLOYMENTS ||--o{ DEPLOYMENT_APPROVALS : "requires"
    DEPLOYMENTS ||--o{ DEPLOYMENT_EVENTS : "logs"
    INCIDENTS ||--o{ INCIDENT_TIMELINE : "chronicles"
    INCIDENTS ||--o{ INCIDENT_NOTES : "documents"
    NOTIFICATIONS ||--o{ EMAIL_DELIVERIES : "dispatches"
```

## 3. Indexing & Performance Guidelines

- **Primary Keys**: `UUID` generated via `gen_random_uuid()` (`pgcrypto` extension).
- **Time-Series Queries**: Composite B-tree indexes `(service_id, recorded_at DESC)` on `monitoring.metric_snapshots` and `(service_name, severity, logged_at DESC)` on `logs.application_logs`.
- **Correlation Lookups**: Indexed `request_id` and `trace_id` on `logs.application_logs` and `logs.audit_logs`.
- **Alert Deduplication**: Partial unique index on `alerts.alerts(rule_id, service_id) WHERE status IN ('OPEN', 'ACKNOWLEDGED')` so repeated breach ticks update `last_seen_at` and `breach_count` rather than spamming duplicate alerts.
- **Auditability**: Every primary entity carries `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()` and `updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`.

## 4. Migration & Seed Strategy

- Migrations live in `database/migrations/` as ordered, idempotent SQL scripts (`001_init_schemas.sql` through `010_analytics_views.sql`).
- Seed data lives in `database/seeds/001_seed_data.sql` and provides:
  - Demo roles (`ADMIN`, `SRE_LEAD`, `DEVOPS_ENGINEER`, `INSTRUCTOR`, `VIEWER`) and permissions.
  - Sample accounts (`admin@cloudops.local`, `sre@cloudops.local`, `instructor@cloudops.local`, `viewer@cloudops.local`) with bcrypt hashes documented for classroom login.
  - 3 engineering teams (`Platform SRE`, `Core Payments`, `Cloud Infrastructure`).
  - 10 monitored microservices (matching the real services + business scenario `payment-service`).
  - Default alert rules (CPU > 80%/90%, Memory > 85%, Latency > 500ms, Error Rate > 5%, Service Unhealthy).
  - Historical deployments, sample resolved & active incidents, initial logs, and SLO targets so every dashboard chart is populated from real PostgreSQL rows immediately on first boot.
