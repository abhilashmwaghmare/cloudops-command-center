import { describe, expect, it } from 'vitest';
import { LogsRepository } from '../src/repositories/logs.repository';
import { LogsService } from '../src/services/logs.service';

describe('Log Management Service', () => {
  it('returns service metadata aligned with service catalog', async () => {
    const service = new LogsService(new LogsRepository());
    const meta = await service.getServiceMetadata();
    expect(meta.service).toBe('log-service');
    expect(meta.status).toBe('OPERATIONAL');
  });
});
