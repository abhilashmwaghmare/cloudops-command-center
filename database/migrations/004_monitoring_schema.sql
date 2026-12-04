-- 004_monitoring_schema.sql
-- Owned by: services/monitoring-service

CREATE TABLE IF NOT EXISTS monitoring.monitored_services (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    service_key         VARCHAR(80) NOT NULL UNIQUE,
    display_name        VARCHAR(120) NOT NULL,
    runtime             VARCHAR(64) NOT NULL,
    environment         VARCHAR(32) NOT NULL DEFAULT 'production',
    version             VARCHAR(40) NOT NULL DEFAULT '1.0.0',
    owner_team          VARCHAR(120) NOT NULL DEFAULT 'Platform SRE',
    status              VARCHAR(32) NOT NULL DEFAULT 'HEALTHY' CHECK (status IN ('HEALTHY', 'DEGRADED', 'UNHEALTHY', 'MAINTENANCE')),
    data_source         VARCHAR(32) NOT NULL DEFAULT 'SIMULATED' CHECK (data_source IN ('SIMULATED', 'AWS_CLOUDWATCH', 'LIVE_PROBE')),
    last_heartbeat_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS monitoring.metric_snapshots (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    service_id          UUID NOT NULL REFERENCES monitoring.monitored_services(id) ON DELETE CASCADE,
    cpu_percent         NUMERIC(5,2) NOT NULL CHECK (cpu_percent >= 0 AND cpu_percent <= 100),
    memory_percent      NUMERIC(5,2) NOT NULL CHECK (memory_percent >= 0 AND memory_percent <= 100),
    disk_percent        NUMERIC(5,2) NOT NULL CHECK (disk_percent >= 0 AND disk_percent <= 100),
    network_in_mbps     NUMERIC(10,2) NOT NULL DEFAULT 0,
    network_out_mbps    NUMERIC(10,2) NOT NULL DEFAULT 0,
    latency_ms          NUMERIC(10,2) NOT NULL DEFAULT 0,
    error_rate_percent  NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (error_rate_percent >= 0 AND error_rate_percent <= 100),
    requests_per_sec    NUMERIC(10,2) NOT NULL DEFAULT 0,
    health_status       VARCHAR(32) NOT NULL CHECK (health_status IN ('HEALTHY', 'DEGRADED', 'UNHEALTHY')),
    data_source         VARCHAR(32) NOT NULL DEFAULT 'SIMULATED' CHECK (data_source IN ('SIMULATED', 'AWS_CLOUDWATCH', 'LIVE_PROBE')),
    scenario            VARCHAR(40) NOT NULL DEFAULT 'NORMAL',
    recorded_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS monitoring.simulator_state (
    id                  SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    active_scenario     VARCHAR(40) NOT NULL DEFAULT 'NORMAL' CHECK (
        active_scenario IN ('NORMAL', 'HIGH_CPU', 'HIGH_MEMORY', 'HIGH_LATENCY', 'SERVICE_FAILURE', 'RECOVERY')
    ),
    target_service_key  VARCHAR(80),
    triggered_by        VARCHAR(150) NOT NULL DEFAULT 'system',
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_metrics_service_time ON monitoring.metric_snapshots(service_id, recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_metrics_recorded_at ON monitoring.metric_snapshots(recorded_at DESC);

DROP TRIGGER IF EXISTS trg_monitoring_services_updated ON monitoring.monitored_services;
CREATE TRIGGER trg_monitoring_services_updated
    BEFORE UPDATE ON monitoring.monitored_services
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
