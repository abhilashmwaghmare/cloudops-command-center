import { describe, expect, it, vi } from 'vitest';
import { requireRoles } from '../src/middleware/auth.middleware';
import { GatewayRepository } from '../src/repositories/gateway.repository';
import { DOWNSTREAM_TARGETS, GatewayService } from '../src/services/gateway.service';

describe('API Gateway', () => {
  it('registers all 9 downstream microservices', () => {
    expect(DOWNSTREAM_TARGETS).toHaveLength(9);
  });

  it('returns operational gateway metadata', async () => {
    const service = new GatewayService(new GatewayRepository());
    const meta = await service.getServiceMetadata();
    expect(meta.service).toBe('api-gateway');
    expect(meta.downstreamCount).toBe(9);
  });

  it('enforces RBAC role guards', () => {
    const guard = requireRoles('ADMIN', 'INSTRUCTOR');
    const next = vi.fn();
    guard({ user: { id: '1', email: 'v@cloudops.local', role: 'VIEWER', jti: 'j1' } } as never, {} as never, next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 403, code: 'FORBIDDEN' }));
  });
});
