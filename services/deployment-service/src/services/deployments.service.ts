import { env } from '../config/env';
import { DeploymentsRepository } from '../repositories/deployments.repository';

export class DeploymentsService {
  constructor(private readonly repository: DeploymentsRepository) {}

  async getServiceMetadata() {
    return {
      service: env.SERVICE_NAME,
      domain: 'deployments',
      appMode: env.APP_MODE,
      ownedSchema: "deployments",
      apiPrefixes: ["/api/v1/deployments"],
      summary: "Deployment lifecycle, version tracking, release approvals, and rollback orchestration",
      status: 'OPERATIONAL',
    };
  }
}
