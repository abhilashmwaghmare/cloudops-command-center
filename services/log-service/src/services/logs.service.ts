import type { DualEventBus } from '@cloudops/shared';
import { env } from '../config/env';
import type { LogQueryFilters, LogsRepository } from '../repositories/logs.repository';

export class LogsService {
  constructor(
    private readonly repository: LogsRepository,
    private readonly eventBus?: DualEventBus,
  ) {}

  async getServiceMetadata() {
    return {
      service: env.SERVICE_NAME,
      domain: 'logs',
      appMode: env.APP_MODE,
      ownedSchema: 'logs',
      status: 'OPERATIONAL',
    };
  }

  queryLogs(filters: LogQueryFilters) {
    return this.repository.queryLogs(filters);
  }

  ingestLog(input: {
    serviceKey: string;
    severity: 'DEBUG' | 'INFO' | 'WARN' | 'ERROR' | 'FATAL';
    message: string;
    requestId?: string | null;
    traceId?: string | null;
    environment?: string;
    metadata?: Record<string, unknown>;
  }) {
    return this.repository.insertLog(input);
  }

  getStats() {
    return this.repository.getStats();
  }

  listAuditLogs(limit?: number) {
    return this.repository.listAuditLogs(limit);
  }

  recordAuditLog(input: {
    actorId?: string | null;
    actorEmail: string;
    actorRole?: string | null;
    action: string;
    resourceType: string;
    resourceId?: string | null;
    requestId?: string | null;
    ipAddress?: string | null;
    outcome?: 'SUCCESS' | 'FAILURE' | 'DENIED';
    details?: Record<string, unknown>;
  }) {
    return this.repository.insertAuditLog(input);
  }

  async startEventConsumers(): Promise<void> {
    if (!this.eventBus) return;

    await this.eventBus.subscribe('cloudops:events:logs', async (event) => {
      const payload = event.payload as Record<string, unknown>;
      await this.repository.insertLog({
        serviceKey: String(payload.serviceKey || event.sourceService),
        severity: (payload.severity as 'DEBUG' | 'INFO' | 'WARN' | 'ERROR' | 'FATAL') || 'INFO',
        message: String(payload.message || event.eventType),
        requestId: String(payload.requestId || event.correlationId),
        traceId: payload.traceId ? String(payload.traceId) : undefined,
        metadata: (payload.metadata as Record<string, unknown>) || {},
      });
    });

    await this.eventBus.subscribe('cloudops:events:alerts', async (event) => {
      const alert = event.payload as Record<string, unknown>;
      await this.repository.insertLog({
        serviceKey: String(alert.service_key || 'alert-service'),
        severity: alert.severity === 'CRITICAL' ? 'ERROR' : 'WARN',
        message: `[${event.eventType}] ${alert.title}: ${alert.message}`,
        requestId: event.correlationId,
        metadata: { alertId: alert.id, status: alert.status },
      });
    });
  }
}
