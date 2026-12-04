# Database (`database/`)

Contains ordered PostgreSQL 16 schema migrations, seed data, and read-only analytics views:

- `migrations/` — Schema-per-service DDL (`auth`, `users`, `monitoring`, `alerts`, `deployments`, `incidents`, `logs`, `analytics`, `notifications`) with primary keys, foreign keys, indexes, constraints, and `updated_at` triggers.
- `seeds/` — Classroom & demo seed data (roles, permissions, sample users, 3 teams, 10 monitored services, alert rules, historical deployments, incidents, logs, and SLO targets).
- **Implementation Phase**: Phase 2
