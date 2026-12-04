import { describe, expect, it } from 'vitest';
import { IncidentsRepository } from '../src/repositories/incidents.repository';
import { IncidentsService } from '../src/services/incidents.service';

describe('Incident Management Service', () => {
  it('returns service metadata aligned with service catalog', async () => {
    const service = new IncidentsService(new IncidentsRepository());
    const meta = await service.getServiceMetadata();
    expect(meta.service).toBe('incident-service');
    expect(meta.status).toBe('OPERATIONAL');
  });
});
