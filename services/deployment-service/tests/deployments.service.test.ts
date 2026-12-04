import { describe, expect, it } from 'vitest';
import { DeploymentsRepository } from '../src/repositories/deployments.repository';
import { DeploymentsService } from '../src/services/deployments.service';

describe('Deployment Management Service', () => {
  it('returns service metadata aligned with service catalog', async () => {
    const service = new DeploymentsService(new DeploymentsRepository());
    const meta = await service.getServiceMetadata();
    expect(meta.service).toBe('deployment-service');
    expect(meta.status).toBe('OPERATIONAL');
  });
});
