import { env } from '../config/env';
import { LogsRepository } from '../repositories/logs.repository';

export class LogsService {
  constructor(private readonly repository: LogsRepository) {}

  async getServiceMetadata() {
    return {
      service: env.SERVICE_NAME,
      domain: 'logs',
      appMode: env.APP_MODE,
      ownedSchema: "logs",
      apiPrefixes: ["/api/v1/logs", "/api/v1/audit-logs"],
      summary: "Centralized structured log ingestion, filtering, search, and request_id correlation",
      status: 'OPERATIONAL',
    };
  }
}
