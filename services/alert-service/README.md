# Service 5: Alert Management Service (`alert-service`)

- **Port**: `8004`
- **Runtime**: Node.js 20 + Express 4 + TypeScript
- **Owned PostgreSQL Schema**: `alerts` (`alert_rules`, `alerts`, `alert_events`)
- **Responsibilities**:
  - CRUD for configurable CPU, memory, disk, latency, error-rate, and availability alert rules
  - Real-time evaluation against `metrics.ingested` events with deduplication
  - Severity levels: `CRITICAL`, `WARNING`, `INFO`
  - Alert acknowledgement, resolution, and audit trail
  - Emit `alerts.triggered`, `alerts.updated`, and `notifications.dispatch` events
- **Implementation Phase**: Phase 3
