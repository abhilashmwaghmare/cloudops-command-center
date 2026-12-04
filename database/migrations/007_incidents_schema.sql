-- 007_incidents_schema.sql
-- Owned by: services/incident-service

CREATE TABLE IF NOT EXISTS incidents.incidents (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    incident_code       VARCHAR(32) NOT NULL UNIQUE,
    title               VARCHAR(240) NOT NULL,
    description         TEXT NOT NULL,
    service_key         VARCHAR(80) NOT NULL,
    linked_alert_id     UUID,
    priority            VARCHAR(8) NOT NULL DEFAULT 'P2' CHECK (priority IN ('P1', 'P2', 'P3', 'P4')),
    status              VARCHAR(24) NOT NULL DEFAULT 'OPEN' CHECK (
        status IN ('OPEN', 'INVESTIGATING', 'MITIGATED', 'RESOLVED', 'POSTMORTEM')
    ),
    assignee_id         UUID,
    assignee_email      VARCHAR(255),
    reporter_email      VARCHAR(255) NOT NULL,
    resolution_notes    TEXT,
    acknowledged_at     TIMESTAMPTZ,
    resolved_at         TIMESTAMPTZ,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS incidents.incident_timeline (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    incident_id         UUID NOT NULL REFERENCES incidents.incidents(id) ON DELETE CASCADE,
    event_type          VARCHAR(48) NOT NULL,
    actor_email         VARCHAR(255) NOT NULL,
    summary             TEXT NOT NULL,
    metadata            JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS incidents.incident_notes (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    incident_id         UUID NOT NULL REFERENCES incidents.incidents(id) ON DELETE CASCADE,
    author_email        VARCHAR(255) NOT NULL,
    body                TEXT NOT NULL,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_incidents_status_priority ON incidents.incidents(status, priority, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_incidents_service ON incidents.incidents(service_key, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_incident_timeline_inc ON incidents.incident_timeline(incident_id, created_at ASC);

DROP TRIGGER IF EXISTS trg_incidents_updated ON incidents.incidents;
CREATE TRIGGER trg_incidents_updated
    BEFORE UPDATE ON incidents.incidents
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
