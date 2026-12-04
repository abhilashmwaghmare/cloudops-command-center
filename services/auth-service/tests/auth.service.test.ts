import { describe, expect, it, vi } from 'vitest';
import { AuthService } from '../src/services/auth.service';
import type { AuthRepository } from '../src/repositories/auth.repository';

describe('AuthService', () => {
  it('mints and verifies JWT access tokens with role claims', async () => {
    const repo = {} as AuthRepository;
    const service = new AuthService(repo);
    const { token } = service.mintAccessToken('user-123', 'sre@cloudops.local', 'SRE_LEAD');
    const claims = await service.verifyAccessToken(token);
    expect(claims.sub).toBe('user-123');
    expect(claims.email).toBe('sre@cloudops.local');
    expect(claims.role).toBe('SRE_LEAD');
  });

  it('rejects duplicate email registration with 409', async () => {
    const repo = {
      findByEmail: vi.fn().mockResolvedValue({ id: '1', email: 'sre@cloudops.local' }),
    } as unknown as AuthRepository;
    const service = new AuthService(repo);
    await expect(
      service.register({ email: 'sre@cloudops.local', password: 'Password@123' }),
    ).rejects.toMatchObject({ statusCode: 409, code: 'EMAIL_EXISTS' });
  });
});
