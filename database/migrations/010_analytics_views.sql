-- 010_analytics_views.sql
-- Owned by: services/analytics-service (tables + read-only cross-domain views)

CREATE TABLE IF NOT EXISTS analytics.slo_targets (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    service_key         VARCHAR(80) NOT NULL UNIQUE,
    availability_target NUMERIC(6,3) NOT NULL DEFAULT 99.900,
    p95_latency_ms      NUMERIC(10,2) NOT NULL DEFAULT 250.00,
    max_error_rate      NUMERIC(5,2) NOT NULL DEFAULT 1.00,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS analytics.report_snapshots (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    report_name         VARCHAR(160) NOT NULL,
    report_type         VARCHAR(48) NOT NULL CHECK (
        report_type IN ('EXECUTIVE_SUMMARY', 'AVAILABILITY', 'DEPLOYMENTS', 'INCIDENTS', 'RESOURCES')
    ),
    generated_by        VARCHAR(255) NOT NULL,
    storage_location    VARCHAR(64) NOT NULL DEFAULT 'LOCAL_DB',
    s3_object_key       TEXT,
    payload             JSONB NOT NULL,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE OR REPLACE VIEW analytics.v_service_availability AS
SELECT
    ms.service_key,
    ms.display_name,
    ms.status AS current_status,
    ms.data_source,
    COUNT(snap.id) AS total_samples,
    ROUND(
        100.0 * COALESCE(SUM(CASE WHEN snap.health_status = 'HEALTHY' THEN 1 ELSE 0 END), 0)
        / NULLIF(COUNT(snap.id), 0),
        2
    ) AS availability_percent,
    ROUND(AVG(snap.cpu_percent)::numeric, 2) AS avg_cpu_percent,
    ROUND(AVG(snap.memory_percent)::numeric, 2) AS avg_memory_percent,
    ROUND(AVG(snap.latency_ms)::numeric, 2) AS avg_latency_ms,
    ROUND(AVG(snap.error_rate_percent)::numeric, 2) AS avg_error_rate_percent
FROM monitoring.monitored_services ms
LEFT JOIN monitoring.metric_snapshots snap
    ON snap.service_id = ms.id
    AND snap.recorded_at >= NOW() - INTERVAL '24 hours'
GROUP BY ms.id, ms.service_key, ms.display_name, ms.status, ms.data_source;

CREATE OR REPLACE VIEW analytics.v_deployment_summary AS
SELECT
    COUNT(*) AS total_deployments,
    SUM(CASE WHEN status = 'SUCCEEDED' THEN 1 ELSE 0 END) AS succeeded_count,
    SUM(CASE WHEN status = 'FAILED' THEN 1 ELSE 0 END) AS failed_count,
    SUM(CASE WHEN status = 'ROLLED_BACK' THEN 1 ELSE 0 END) AS rolled_back_count,
    ROUND(
        100.0 * SUM(CASE WHEN status = 'SUCCEEDED' THEN 1 ELSE 0 END) / NULLIF(COUNT(*), 0),
        2
    ) AS success_rate_percent
FROM deployments.deployments;
