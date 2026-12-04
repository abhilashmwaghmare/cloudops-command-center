-- 003_users_schema.sql
-- Owned by: services/user-service

CREATE TABLE IF NOT EXISTS users.roles (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code            VARCHAR(50) NOT NULL UNIQUE,
    name            VARCHAR(100) NOT NULL,
    description     TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS users.permissions (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code            VARCHAR(100) NOT NULL UNIQUE,
    resource        VARCHAR(64) NOT NULL,
    action          VARCHAR(64) NOT NULL,
    description     TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS users.role_permissions (
    role_id         UUID NOT NULL REFERENCES users.roles(id) ON DELETE CASCADE,
    permission_id   UUID NOT NULL REFERENCES users.permissions(id) ON DELETE CASCADE,
    PRIMARY KEY (role_id, permission_id)
);

CREATE TABLE IF NOT EXISTS users.profiles (
    id              UUID PRIMARY KEY,
    email           VARCHAR(255) NOT NULL UNIQUE,
    full_name       VARCHAR(150) NOT NULL,
    job_title       VARCHAR(120),
    role_id         UUID REFERENCES users.roles(id) ON DELETE SET NULL,
    status          VARCHAR(32) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INACTIVE', 'SUSPENDED')),
    avatar_url      TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS users.teams (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name            VARCHAR(120) NOT NULL UNIQUE,
    slug            VARCHAR(120) NOT NULL UNIQUE,
    description     TEXT,
    oncall_channel  VARCHAR(120),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS users.team_members (
    team_id         UUID NOT NULL REFERENCES users.teams(id) ON DELETE CASCADE,
    user_id         UUID NOT NULL REFERENCES users.profiles(id) ON DELETE CASCADE,
    team_role       VARCHAR(50) NOT NULL DEFAULT 'MEMBER' CHECK (team_role IN ('LEAD', 'ON_CALL', 'MEMBER')),
    joined_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (team_id, user_id)
);

CREATE TABLE IF NOT EXISTS users.activity_history (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID NOT NULL REFERENCES users.profiles(id) ON DELETE CASCADE,
    action          VARCHAR(120) NOT NULL,
    target_type     VARCHAR(64),
    target_id       VARCHAR(128),
    details         JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_activity_user ON users.activity_history(user_id, created_at DESC);

DROP TRIGGER IF EXISTS trg_users_profiles_updated ON users.profiles;
CREATE TRIGGER trg_users_profiles_updated
    BEFORE UPDATE ON users.profiles
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_users_teams_updated ON users.teams;
CREATE TRIGGER trg_users_teams_updated
    BEFORE UPDATE ON users.teams
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
