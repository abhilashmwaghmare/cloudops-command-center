import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import type Redis from 'ioredis';
import jwt from 'jsonwebtoken';
import { HttpError } from '@cloudops/shared';
import { env } from '../config/env';
import type { AuthRepository } from '../repositories/auth.repository';

export interface AccessTokenClaims {
  sub: string;
  email: string;
  role: string;
  jti: string;
  type: 'access';
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  expiresIn: string;
  user: {
    id: string;
    email: string;
    role: string;
  };
}

export const ALLOWED_ROLES = ['ADMIN', 'SRE_LEAD', 'DEVOPS_ENGINEER', 'INSTRUCTOR', 'VIEWER'] as const;

export class AuthService {
  constructor(
    private readonly repository: AuthRepository,
    private readonly redis?: Redis,
  ) {}

  hashToken(rawToken: string): string {
    return crypto.createHash('sha256').update(rawToken).digest('hex');
  }

  mintAccessToken(userId: string, email: string, role: string): { token: string; jti: string } {
    const jti = crypto.randomUUID();
    const token = jwt.sign(
      { sub: userId, email, role, jti, type: 'access' } satisfies AccessTokenClaims,
      env.JWT_ACCESS_SECRET,
      { expiresIn: env.JWT_ACCESS_EXPIRES_IN as jwt.SignOptions['expiresIn'] },
    );
    return { token, jti };
  }

  mintRefreshToken(userId: string): string {
    return jwt.sign(
      { sub: userId, jti: crypto.randomUUID(), type: 'refresh' },
      env.JWT_REFRESH_SECRET,
      { expiresIn: env.JWT_REFRESH_EXPIRES_IN as jwt.SignOptions['expiresIn'] },
    );
  }

  async verifyAccessToken(token: string): Promise<AccessTokenClaims> {
    let payload: AccessTokenClaims;
    try {
      payload = jwt.verify(token, env.JWT_ACCESS_SECRET) as AccessTokenClaims;
    } catch {
      throw new HttpError(401, 'INVALID_TOKEN', 'Access token is invalid or expired');
    }

    if (payload.type !== 'access') {
      throw new HttpError(401, 'INVALID_TOKEN_TYPE', 'Expected an access token');
    }

    if (this.redis) {
      const revoked = await this.redis.get(`revoked:jti:${payload.jti}`).catch(() => null);
      if (revoked) {
        throw new HttpError(401, 'TOKEN_REVOKED', 'Access token has been revoked');
      }
    }

    return payload;
  }

  async register(input: {
    email: string;
    password: string;
    role?: string;
    ipAddress?: string;
    userAgent?: string;
  }): Promise<TokenPair> {
    const existing = await this.repository.findByEmail(input.email);
    if (existing) {
      throw new HttpError(409, 'EMAIL_EXISTS', 'An account with this email already exists');
    }

    const roleCode =
      input.role && ALLOWED_ROLES.includes(input.role as (typeof ALLOWED_ROLES)[number])
        ? input.role
        : 'DEVOPS_ENGINEER';

    const passwordHash = await bcrypt.hash(input.password, env.BCRYPT_ROUNDS);
    const created = await this.repository.createCredential(input.email, passwordHash, roleCode);
    await this.repository.recordAuthEvent(created.id, created.email, 'USER_REGISTERED', input.ipAddress, {
      role: roleCode,
    });

    return this.issueTokenPair(created.id, created.email, created.role_code, input.userAgent, input.ipAddress);
  }

  async login(input: {
    email: string;
    password: string;
    ipAddress?: string;
    userAgent?: string;
  }): Promise<TokenPair> {
    const credential = await this.repository.findByEmail(input.email);
    if (!credential || !credential.is_active) {
      await this.repository.recordAuthEvent(null, input.email, 'LOGIN_FAILED', input.ipAddress, {
        reason: 'not_found_or_inactive',
      });
      throw new HttpError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
    }

    const passwordMatches = await bcrypt.compare(input.password, credential.password_hash);
    if (!passwordMatches) {
      await this.repository.recordAuthEvent(credential.id, credential.email, 'LOGIN_FAILED', input.ipAddress, {
        reason: 'bad_password',
      });
      throw new HttpError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
    }

    await this.repository.touchLastLogin(credential.id);
    await this.repository.recordAuthEvent(credential.id, credential.email, 'LOGIN_SUCCEEDED', input.ipAddress);

    return this.issueTokenPair(
      credential.id,
      credential.email,
      credential.role_code,
      input.userAgent,
      input.ipAddress,
    );
  }

  async refresh(refreshToken: string, ipAddress?: string, userAgent?: string): Promise<TokenPair> {
    try {
      jwt.verify(refreshToken, env.JWT_REFRESH_SECRET);
    } catch {
      throw new HttpError(401, 'INVALID_REFRESH_TOKEN', 'Refresh token is invalid or expired');
    }

    const tokenHash = this.hashToken(refreshToken);
    const stored = await this.repository.findActiveRefreshToken(tokenHash);
    if (!stored) {
      throw new HttpError(401, 'REFRESH_TOKEN_REVOKED', 'Refresh token has been revoked or expired');
    }

    const credential = await this.repository.findById(stored.credential_id);
    if (!credential || !credential.is_active) {
      throw new HttpError(401, 'ACCOUNT_INACTIVE', 'Account is inactive');
    }

    // Rotate refresh token
    await this.repository.revokeRefreshToken(tokenHash);
    return this.issueTokenPair(credential.id, credential.email, credential.role_code, userAgent, ipAddress);
  }

  async logout(accessToken?: string, refreshToken?: string): Promise<void> {
    if (refreshToken) {
      await this.repository.revokeRefreshToken(this.hashToken(refreshToken));
    }

    if (accessToken && this.redis) {
      const decoded = jwt.decode(accessToken) as (AccessTokenClaims & { exp?: number }) | null;
      if (decoded?.jti && decoded?.exp) {
        const ttl = Math.max(decoded.exp - Math.floor(Date.now() / 1000), 60);
        await this.redis.setex(`revoked:jti:${decoded.jti}`, ttl, '1').catch(() => undefined);
      }
    }
  }

  async getProfile(userId: string) {
    const credential = await this.repository.findById(userId);
    if (!credential) {
      throw new HttpError(404, 'USER_NOT_FOUND', 'Authenticated user record not found');
    }
    return {
      id: credential.id,
      email: credential.email,
      role: credential.role_code,
      isActive: credential.is_active,
      lastLoginAt: credential.last_login_at,
      createdAt: credential.created_at,
    };
  }

  async ensureDemoUsers(): Promise<void> {
    if (env.SEED_DEMO_USERS !== 'true') return;
    const demoAccounts = [
      { email: 'admin@cloudops.local', role: 'ADMIN' },
      { email: 'sre@cloudops.local', role: 'SRE_LEAD' },
      { email: 'devops@cloudops.local', role: 'DEVOPS_ENGINEER' },
      { email: 'instructor@cloudops.local', role: 'INSTRUCTOR' },
      { email: 'viewer@cloudops.local', role: 'VIEWER' },
    ];
    const hash = await bcrypt.hash('CloudOps@2026!', 10);
    for (const acc of demoAccounts) {
      const existing = await this.repository.findByEmail(acc.email);
      if (!existing) {
        await this.repository.createCredential(acc.email, hash, acc.role);
      }
    }
  }

  private async issueTokenPair(
    userId: string,
    email: string,
    role: string,
    userAgent?: string,
    ipAddress?: string,
  ): Promise<TokenPair> {
    const { token: accessToken } = this.mintAccessToken(userId, email, role);
    const refreshToken = this.mintRefreshToken(userId);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    await this.repository.saveRefreshToken(userId, this.hashToken(refreshToken), expiresAt, userAgent, ipAddress);

    return {
      accessToken,
      refreshToken,
      expiresIn: env.JWT_ACCESS_EXPIRES_IN,
      user: { id: userId, email, role },
    };
  }

  async getServiceMetadata() {
    return {
      service: env.SERVICE_NAME,
      domain: 'auth',
      appMode: env.APP_MODE,
      ownedSchema: 'auth',
      status: 'OPERATIONAL',
    };
  }
}
