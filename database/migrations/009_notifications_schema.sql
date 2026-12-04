-- 009_notifications_schema.sql
-- Owned by: services/notification-service

CREATE TABLE IF NOT EXISTS notifications.notifications (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    recipient_id    UUID,
    recipient_role  VARCHAR(50),
    category        VARCHAR(40) NOT NULL CHECK (category IN ('ALERT', 'INCIDENT', 'DEPLOYMENT', 'SYSTEM', 'SECURITY')),
    severity        VARCHAR(20) NOT NULL DEFAULT 'INFO' CHECK (severity IN ('CRITICAL', 'WARNING', 'INFO', 'SUCCESS')),
    title           VARCHAR(240) NOT NULL,
    message         TEXT NOT NULL,
    source_service  VARCHAR(80) NOT NULL,
    link_path       VARCHAR(240),
    is_read         BOOLEAN NOT NULL DEFAULT FALSE,
    read_at         TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS notifications.notification_preferences (
    user_id         UUID PRIMARY KEY,
    email_enabled   BOOLEAN NOT NULL DEFAULT TRUE,
    in_app_enabled  BOOLEAN NOT NULL DEFAULT TRUE,
    min_severity    VARCHAR(20) NOT NULL DEFAULT 'WARNING' CHECK (min_severity IN ('CRITICAL', 'WARNING', 'INFO')),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS notifications.email_deliveries (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    notification_id UUID REFERENCES notifications.notifications(id) ON DELETE SET NULL,
    recipient_email VARCHAR(255) NOT NULL,
    provider        VARCHAR(32) NOT NULL DEFAULT 'mock',
    subject         VARCHAR(240) NOT NULL,
    status          VARCHAR(24) NOT NULL DEFAULT 'SENT' CHECK (status IN ('QUEUED', 'SENT', 'FAILED', 'MOCKED')),
    error_message   TEXT,
    sent_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_recipient_read ON notifications.notifications(recipient_id, is_read, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_created ON notifications.notifications(created_at DESC);
