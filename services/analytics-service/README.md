# Service 9: Analytics and Reporting Service (`analytics-service`)

- **Port**: `8008`
- **Runtime**: Python 3.12 + FastAPI 0.115 + Pydantic v2 + SQLAlchemy/asyncpg
- **Owned PostgreSQL Schema**: `analytics` (`report_snapshots`, `slo_targets`) + read-only operational analytics queries
- **Responsibilities**:
  - Compute service availability percentages, SLO burn rates, and uptime statistics
  - Compute deployment success/rollback rates, incident MTTR/MTTA, resource utilization percentiles, and API performance trends
  - Generate exportable JSON/CSV operational reports (with optional S3 upload when `APP_MODE=AWS_MODE` and `AWS_S3_REPORTS_ENABLED=true`)
- **Implementation Phase**: Phase 4
