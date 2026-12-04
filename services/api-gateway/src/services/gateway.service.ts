import { env } from '../config/env';
import type { GatewayRepository } from '../repositories/gateway.repository';

export interface DownstreamServiceTarget {
  id: string;
  url: string;
  prefixes: string[];
}

export const DOWNSTREAM_TARGETS: DownstreamServiceTarget[] = [
  { id: 'auth-service', url: env.AUTH_SERVICE_URL, prefixes: ['/api/v1/auth'] },
  { id: 'user-service', url: env.USER_SERVICE_URL, prefixes: ['/api/v1/users', '/api/v1/teams', '/api/v1/roles'] },
  {
    id: 'monitoring-service',
    url: env.MONITORING_SERVICE_URL,
    prefixes: ['/api/v1/monitoring', '/api/v1/services', '/api/v1/simulator'],
  },
  { id: 'alert-service', url: env.ALERT_SERVICE_URL, prefixes: ['/api/v1/alerts', '/api/v1/alert-rules'] },
  { id: 'deployment-service', url: env.DEPLOYMENT_SERVICE_URL, prefixes: ['/api/v1/deployments'] },
  { id: 'incident-service', url: env.INCIDENT_SERVICE_URL, prefixes: ['/api/v1/incidents'] },
  { id: 'log-service', url: env.LOG_SERVICE_URL, prefixes: ['/api/v1/logs', '/api/v1/audit-logs'] },
  { id: 'analytics-service', url: env.ANALYTICS_SERVICE_URL, prefixes: ['/api/v1/analytics', '/api/v1/reports'] },
  { id: 'notification-service', url: env.NOTIFICATION_SERVICE_URL, prefixes: ['/api/v1/notifications'] },
];

export class GatewayService {
  constructor(private readonly _repository: GatewayRepository) {}

  async getServiceMetadata() {
    return {
      service: env.SERVICE_NAME,
      domain: 'gateway',
      appMode: env.APP_MODE,
      downstreamCount: DOWNSTREAM_TARGETS.length,
      status: 'OPERATIONAL',
    };
  }

  async aggregateFleetHealth() {
    const checks = await Promise.all(
      DOWNSTREAM_TARGETS.map(async (target) => {
        const started = Date.now();
        try {
          const response = await fetch(`${target.url}/health`, {
            signal: AbortSignal.timeout(2500),
          });
          return {
            service: target.id,
            status: response.ok ? 'HEALTHY' : 'UNHEALTHY',
            httpStatus: response.status,
            latencyMs: Date.now() - started,
          };
        } catch (err) {
          return {
            service: target.id,
            status: 'UNHEALTHY',
            httpStatus: 0,
            latencyMs: Date.now() - started,
            error: err instanceof Error ? err.message : 'unreachable',
          };
        }
      }),
    );

    const healthy = checks.filter((c) => c.status === 'HEALTHY').length;
    return {
      gateway: 'HEALTHY',
      appMode: env.APP_MODE,
      totalDownstream: checks.length,
      healthyDownstream: healthy,
      unhealthyDownstream: checks.length - healthy,
      services: checks,
      checkedAt: new Date().toISOString(),
    };
  }
}
