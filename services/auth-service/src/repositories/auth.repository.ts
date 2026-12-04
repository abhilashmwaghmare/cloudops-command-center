import type { Pool } from 'pg';

export const OWNED_TABLE = 'auth.credentials';

export interface CredentialRow {
  id: string;
  email: string;
  password_hash: string;
  role_code: string;
  is_active: boolean;
  last_login_at: string | null;
  created_at: string;
}

export interface RefreshTokenRow {
  id: string;
  credential_id: string;
  token_hash: string;
  expires_at: string;
  revoked_at: string | null;
}

export class AuthRepository {
  constructor(private readonly db: Pool) {}

  async ping(): Promise<boolean> {
    const res = await this.db.query('SELECT 1 AS ok');
    return res.rowCount === 1;
  }

  async findByEmail(email: string): Promise<CredentialRow | null> {
    const res = await this.db.query<CredentialRow>(
      `SELECT id, email, password_hash, role_code, is_active, last_login_at, created_at
       FROM auth.credentials WHERE LOWER(email) = LOWER($1) LIMIT 1`,
      [email],
    );
    return res.rows[0] || null;
  }

  async findById(id: string): Promise<CredentialRow | null> {
    const res = await this.db.query<CredentialRow>(
      `SELECT id, email, password_hash, role_code, is_active, last_login_at, created_at
       FROM auth.credentials WHERE id = $1 LIMIT 1`,
      [id],
    );
    return res.rows[0] || null;
  }

  async createCredential(email: string, passwordHash: string, roleCode: string): Promise<CredentialRow> {
    const res = await this.db.query<CredentialRow>(
      `INSERT INTO auth.credentials (email, password_hash, role_code)
       VALUES (LOWER($1), $2, $3)
       RETURNING id, email, password_hash, role_code, is_active, last_login_at, created_at`,
      [email, passwordHash, roleCode],
    );
    return res.rows[0];
  }

  async touchLastLogin(credentialId: string): Promise<void> {
    await this.db.query(`UPDATE auth.credentials SET last_login_at = NOW() WHERE id = $1`, [credentialId]);
  }

  async saveRefreshToken(
    credentialId: string,
    tokenHash: string,
    expiresAt: Date,
    userAgent?: string,
    ipAddress?: string,
  ): Promise<void> {
    await this.db.query(
      `INSERT INTO auth.refresh_tokens (credential_id, token_hash, expires_at, user_agent, ip_address)
       VALUES ($1, $2, $3, $4, $5)`,
      [credentialId, tokenHash, expiresAt.toISOString(), userAgent || null, ipAddress || null],
    );
  }

  async findActiveRefreshToken(tokenHash: string): Promise<RefreshTokenRow | null> {
    const res = await this.db.query<RefreshTokenRow>(
      `SELECT id, credential_id, token_hash, expires_at, revoked_at
       FROM auth.refresh_tokens
       WHERE token_hash = $1 AND revoked_at IS NULL AND expires_at > NOW()
       LIMIT 1`,
      [tokenHash],
    );
    return res.rows[0] || null;
  }

  async revokeRefreshToken(tokenHash: string): Promise<void> {
    await this.db.query(
      `UPDATE auth.refresh_tokens SET revoked_at = NOW() WHERE token_hash = $1 AND revoked_at IS NULL`,
      [tokenHash],
    );
  }

  async recordAuthEvent(
    credentialId: string | null,
    email: string,
    eventType: string,
    ipAddress?: string,
    metadata: Record<string, unknown> = {},
  ): Promise<void> {
    await this.db.query(
      `INSERT INTO auth.auth_events (credential_id, email, event_type, ip_address, metadata)
       VALUES ($1, LOWER($2), $3, $4, $5::jsonb)`,
      [credentialId, email, eventType, ipAddress || null, JSON.stringify(metadata)],
    );
  }
}
