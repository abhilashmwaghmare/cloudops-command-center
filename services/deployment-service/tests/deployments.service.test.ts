import { describe, expect, it, vi } from 'vitest';
import type { DeploymentsRepository } from '../src/repositories/deployments.repository';
import { DeploymentsService } from '../src/services/deployments.service';

describe('DeploymentsService', () => {
  it('requires approval for production deployments', async () => {
    const createDeployment = vi.fn().mockImplementation(async (input) => ({ id: 'd1', ...input }));
    const repo = { createDeployment } as unknown as DeploymentsRepository;
    const service = new DeploymentsService(repo);

    const created = await service.createDeployment({
      serviceKey: 'payment-service',
      version: '2.9.0',
      gitCommitSha: 'abcdef12',
      environment: 'production',
      initiatedByEmail: 'devops@cloudops.local',
    });

    expect(created.status).toBe('PENDING_APPROVAL');
  });

  it('prevents approving a deployment that is not PENDING_APPROVAL', async () => {
    const repo = {
      getById: vi.fn().mockResolvedValue({ id: 'd2', status: 'SUCCEEDED' }),
    } as unknown as DeploymentsRepository;
    const service = new DeploymentsService(repo);

    await expect(service.approveDeployment('d2', 'u1', 'sre@cloudops.local')).rejects.toMatchObject({
      statusCode: 400,
      code: 'INVALID_STATE',
    });
  });
});
