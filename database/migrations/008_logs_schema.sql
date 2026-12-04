-- 008_logs_schema.sql
-- Owned by: services/log-service

CREATE TABLE IF NOT EXISTS logs.application_logs (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    service_key     VARCHAR(80) NOT NULL,
    severity        VARCHAR(16) NOT NULL CHECK (severity IN ('DEBUG', 'INFO', 'WARN', 'ERROR', 'FATAL')),
    message         TEXT NOT NULL,
    request_id      VARCHAR(128),
    trace_id        VARCHAR(128),
    environment     VARCHAR(32) NOT NULL DEFAULT 'production',
    metadata        JSONB NOT NULL DEFAULT '{}'::jsonb,
    logged_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS logs.audit_logs (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_id        UUID,
    actor_email     VARCHAR(255) NOT NULL,
    actor_role      VARCHAR(50),
    action          VARCHAR(120) NOT NULL,
    resource_type   VARCHAR(64) NOT NULL,
    resource_id     VARCHAR(128),
    request_id      VARCHAR(128),
    ip_address      VARCHAR(64),
    outcome         VARCHAR(24) NOT NULL DEFAULT 'SUCCESS' CHECK (outcome IN ('SUCCESS', 'FAILURE', 'DENIED')),
    details         JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_app_logs_service_sev_time ON logs.application_logs(service_key, severity, logged_at DESC);
CREATE INDEX IF NOT EXISTS idx_app_logs_request_id ON logs.application_logs(request_id);
CREATE INDEX IF NOT EXISTS idx_app_logs_trace_id ON logs.application_logs(trace_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON logs.audit_logs(created_at DESC);
