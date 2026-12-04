# Service 4: Infrastructure Monitoring Service (`monitoring-service`)

- **Port**: `8003`
- **Runtime**: Node.js 20 + Express 4 + TypeScript
- **Owned PostgreSQL Schema**: `monitoring` (`monitored_services`, `metric_snapshots`, `simulator_state`)
- **Responsibilities**:
  - Track CPU, memory, disk, network, API latency, error rate, and health across all 10 microservices (including demo workload `payment-service`)
  - Real-time Metrics Simulation Engine supporting scenarios: `NORMAL`, `HIGH_CPU`, `HIGH_MEMORY`, `HIGH_LATENCY`, `SERVICE_FAILURE`, `RECOVERY`
  - Instructor Demo Control Panel endpoints to inject and recover failures live
  - Explicit `data_source` provenance (`SIMULATED` vs opt-in `AWS_CLOUDWATCH` in `AWS_MODE`)
  - Emit `metrics.ingested` and `service.health_changed` events to Redis Pub/Sub & optional Kafka
- **Implementation Phase**: Phase 3
