-- 006_deployments_schema.sql
-- Owned by: services/deployment-service

CREATE TABLE IF NOT EXISTS deployments.deployments (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    service_key             VARCHAR(80) NOT NULL,
    version                 VARCHAR(64) NOT NULL,
    git_commit_sha          VARCHAR(40) NOT NULL,
    environment             VARCHAR(32) NOT NULL CHECK (environment IN ('dev', 'staging', 'production')),
    status                  VARCHAR(32) NOT NULL DEFAULT 'PENDING_APPROVAL' CHECK (
        status IN ('PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'DEPLOYING', 'SUCCEEDED', 'FAILED', 'ROLLED_BACK')
    ),
    initiated_by            UUID,
    initiated_by_email      VARCHAR(255) NOT NULL,
    rollback_of_id          UUID REFERENCES deployments.deployments(id) ON DELETE SET NULL,
    release_notes           TEXT,
    started_at              TIMESTAMPTZ,
    completed_at            TIMESTAMPTZ,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS deployments.deployment_approvals (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    deployment_id           UUID NOT NULL REFERENCES deployments.deployments(id) ON DELETE CASCADE,
    approver_id             UUID,
    approver_email          VARCHAR(255) NOT NULL,
    decision                VARCHAR(24) NOT NULL CHECK (decision IN ('APPROVED', 'REJECTED')),
    comment                 TEXT,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS deployments.deployment_events (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    deployment_id           UUID NOT NULL REFERENCES deployments.deployments(id) ON DELETE CASCADE,
    stage                   VARCHAR(64) NOT NULL,
    message                 TEXT NOT NULL,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_deployments_service_env ON deployments.deployments(service_key, environment, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_deployments_status ON deployments.deployments(status, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_deployments_unique_release
    ON deployments.deployments(service_key, version, git_commit_sha, environment);

DROP TRIGGER IF EXISTS trg_deployments_updated ON deployments.deployments;
CREATE TRIGGER trg_deployments_updated
    BEFORE UPDATE ON deployments.deployments
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
