# Service 8: Log Management Service (`log-service`)

- **Port**: `8007`
- **Runtime**: Node.js 20 + Express 4 + TypeScript
- **Owned PostgreSQL Schema**: `logs` (`application_logs`, `audit_logs`)
- **Responsibilities**:
  - Ingest structured application logs (`DEBUG`, `INFO`, `WARN`, `ERROR`, `FATAL`) via REST and event bus
  - Search and filter logs by service name, severity level, time range, free-text query, and correlation `request_id` / `trace_id`
  - Record immutable platform audit logs for security and compliance tracking
- **Implementation Phase**: Phase 4
