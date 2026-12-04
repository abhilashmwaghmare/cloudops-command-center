import { describe, expect, it, vi } from 'vitest';
import type { IncidentsRepository } from '../src/repositories/incidents.repository';
import { IncidentsService } from '../src/services/incidents.service';

describe('IncidentsService', () => {
  it('generates formatted incident codes and opens incidents', async () => {
    const createIncident = vi.fn().mockImplementation(async (input) => ({ id: 'inc-1', ...input }));
    const repo = { createIncident } as unknown as IncidentsRepository;
    const service = new IncidentsService(repo);

    const inc = await service.createIncident({
      title: 'Payment gateway 503 outage',
      description: 'Health probes failing on payment-service',
      serviceKey: 'payment-service',
      priority: 'P1',
      reporterEmail: 'sre@cloudops.local',
    });

    expect(inc.incidentCode).toMatch(/^INC-\d{4}$/);
    expect(inc.priority).toBe('P1');
  });
});
