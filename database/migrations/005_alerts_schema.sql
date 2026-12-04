-- 005_alerts_schema.sql
-- Owned by: services/alert-service

CREATE TABLE IF NOT EXISTS alerts.alert_rules (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name                VARCHAR(160) NOT NULL UNIQUE,
    service_key         VARCHAR(80),
    metric_name         VARCHAR(64) NOT NULL CHECK (
        metric_name IN ('cpu_percent', 'memory_percent', 'disk_percent', 'latency_ms', 'error_rate_percent', 'health_status')
    ),
    operator            VARCHAR(16) NOT NULL CHECK (operator IN ('GT', 'GTE', 'LT', 'EQ', 'NEQ')),
    threshold_value     NUMERIC(10,2) NOT NULL,
    severity            VARCHAR(20) NOT NULL CHECK (severity IN ('CRITICAL', 'WARNING', 'INFO')),
    is_enabled          BOOLEAN NOT NULL DEFAULT TRUE,
    created_by          UUID,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS alerts.alerts (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    rule_id             UUID REFERENCES alerts.alert_rules(id) ON DELETE SET NULL,
    service_key         VARCHAR(80) NOT NULL,
    title               VARCHAR(240) NOT NULL,
    message             TEXT NOT NULL,
    severity            VARCHAR(20) NOT NULL CHECK (severity IN ('CRITICAL', 'WARNING', 'INFO')),
    status              VARCHAR(24) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'ACKNOWLEDGED', 'RESOLVED')),
    metric_value        NUMERIC(10,2),
    threshold_value     NUMERIC(10,2),
    data_source         VARCHAR(32) NOT NULL DEFAULT 'SIMULATED',
    breach_count        INTEGER NOT NULL DEFAULT 1,
    acknowledged_by     UUID,
    acknowledged_at     TIMESTAMPTZ,
    resolved_by         UUID,
    resolved_at         TIMESTAMPTZ,
    last_seen_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS alerts.alert_events (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    alert_id            UUID NOT NULL REFERENCES alerts.alerts(id) ON DELETE CASCADE,
    event_type          VARCHAR(40) NOT NULL,
    actor_id            UUID,
    note                TEXT,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Deduplicate active alerts per (rule, service)
CREATE UNIQUE INDEX IF NOT EXISTS idx_alerts_active_dedup
    ON alerts.alerts(rule_id, service_key)
    WHERE status IN ('OPEN', 'ACKNOWLEDGED') AND rule_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_alerts_status_severity ON alerts.alerts(status, severity, created_at DESC);

DROP TRIGGER IF EXISTS trg_alert_rules_updated ON alerts.alert_rules;
CREATE TRIGGER trg_alert_rules_updated
    BEFORE UPDATE ON alerts.alert_rules
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_alerts_updated ON alerts.alerts;
CREATE TRIGGER trg_alerts_updated
    BEFORE UPDATE ON alerts.alerts
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
