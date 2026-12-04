-- 002_auth_schema.sql
-- Owned by: services/auth-service

CREATE TABLE IF NOT EXISTS auth.credentials (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email           VARCHAR(255) NOT NULL UNIQUE,
    password_hash   TEXT NOT NULL,
    role_code       VARCHAR(50) NOT NULL DEFAULT 'DEVOPS_ENGINEER',
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    last_login_at   TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS auth.refresh_tokens (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    credential_id   UUID NOT NULL REFERENCES auth.credentials(id) ON DELETE CASCADE,
    token_hash      VARCHAR(128) NOT NULL UNIQUE,
    user_agent      TEXT,
    ip_address      VARCHAR(64),
    expires_at      TIMESTAMPTZ NOT NULL,
    revoked_at      TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS auth.auth_events (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    credential_id   UUID REFERENCES auth.credentials(id) ON DELETE SET NULL,
    email           VARCHAR(255) NOT NULL,
    event_type      VARCHAR(64) NOT NULL,
    ip_address      VARCHAR(64),
    metadata        JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_auth_refresh_credential ON auth.refresh_tokens(credential_id, expires_at DESC);
CREATE INDEX IF NOT EXISTS idx_auth_events_created ON auth.auth_events(created_at DESC);

DROP TRIGGER IF EXISTS trg_auth_credentials_updated ON auth.credentials;
CREATE TRIGGER trg_auth_credentials_updated
    BEFORE UPDATE ON auth.credentials
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
