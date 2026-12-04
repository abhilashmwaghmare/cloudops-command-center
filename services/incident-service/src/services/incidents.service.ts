import { env } from '../config/env';
import { IncidentsRepository } from '../repositories/incidents.repository';

export class IncidentsService {
  constructor(private readonly repository: IncidentsRepository) {}

  async getServiceMetadata() {
    return {
      service: env.SERVICE_NAME,
      domain: 'incidents',
      appMode: env.APP_MODE,
      ownedSchema: "incidents",
      apiPrefixes: ["/api/v1/incidents"],
      summary: "Incident triage, priority/assignment, timeline logging, and resolution notes",
      status: 'OPERATIONAL',
    };
  }
}
