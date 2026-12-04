import crypto from 'node:crypto';
import { HttpError, type DualEventBus } from '@cloudops/shared';
import { env } from '../config/env';
import type { MonitoringRepository } from '../repositories/monitoring.repository';
import { CloudWatchAdapter } from './cloudwatch.adapter';
import {
  generateSimulatedSample,
  type SimulatedMetricSample,
  type SimulatorScenario,
} from './simulator.engine';

export class MonitoringService {
  private readonly cloudWatch = new CloudWatchAdapter();
  private timer: NodeJS.Timeout | null = null;

  constructor(
    private readonly repository: MonitoringRepository,
    private readonly eventBus?: DualEventBus,
  ) {}

  async getServiceMetadata() {
    return {
      service: env.SERVICE_NAME,
      domain: 'monitoring',
      appMode: env.APP_MODE,
      ownedSchema: 'monitoring',
      simulatorEnabled: env.SIMULATOR_ENABLED === 'true',
      awsCloudWatchEnabled: env.APP_MODE === 'AWS_MODE' && env.AWS_CLOUDWATCH_ENABLED === 'true',
      status: 'OPERATIONAL',
    };
  }

  async getOverview() {
    const [services, latestMetrics, simState] = await Promise.all([
      this.repository.listServices(),
      this.repository.getRecentMetrics(undefined, 20),
      this.repository.getSimulatorState(),
    ]);

    const healthy = services.filter((s) => s.status === 'HEALTHY').length;
    const degraded = services.filter((s) => s.status === 'DEGRADED').length;
    const unhealthy = services.filter((s) => s.status === 'UNHEALTHY').length;

    const avg = (key: string) =>
      latestMetrics.length
        ? Number(
            (
              latestMetrics.reduce((acc, row) => acc + Number(row[key] || 0), 0) / latestMetrics.length
            ).toFixed(2),
          )
        : 0;

    return {
      appMode: env.APP_MODE,
      dataSource: 'SIMULATED',
      totalServices: services.length,
      healthyServices: healthy,
      degradedServices: degraded,
      unhealthyServices: unhealthy,
      avgCpuPercent: avg('cpu_percent'),
      avgMemoryPercent: avg('memory_percent'),
      avgLatencyMs: avg('latency_ms'),
      avgErrorRatePercent: avg('error_rate_percent'),
      networkInMbps: avg('network_in_mbps'),
      networkOutMbps: avg('network_out_mbps'),
      simulator: simState,
      updatedAt: new Date().toISOString(),
    };
  }

  listServices() {
    return this.repository.listServices();
  }

  async getService(serviceKey: string) {
    const svc = await this.repository.getServiceByKey(serviceKey);
    if (!svc) throw new HttpError(404, 'SERVICE_NOT_FOUND', `Service '${serviceKey}' not found`);
    return svc;
  }

  getMetrics(serviceKey?: string, limit?: number) {
    return this.repository.getRecentMetrics(serviceKey, limit);
  }

  getAwsCloudWatchMetrics() {
    return this.cloudWatch.fetchEc2Metrics();
  }

  getSimulatorStatus() {
    return this.repository.getSimulatorState();
  }

  async triggerScenario(scenario: SimulatorScenario, targetServiceKey: string | null, triggeredBy: string) {
    const updated = await this.repository.setSimulatorState(scenario, targetServiceKey, triggeredBy);
    const samples = await this.runSimulationTick();
    return { simulator: updated, generatedSamples: samples.length, dataSource: 'SIMULATED' };
  }

  async runSimulationTick(): Promise<SimulatedMetricSample[]> {
    const [services, state] = await Promise.all([
      this.repository.listServices(),
      this.repository.getSimulatorState(),
    ]);

    const samples: SimulatedMetricSample[] = [];
    for (const svc of services) {
      const sample = generateSimulatedSample(
        svc.service_key,
        state.active_scenario,
        state.target_service_key,
      );
      await this.repository.insertMetricSnapshot(svc.id, sample);
      await this.repository.updateServiceStatus(svc.id, sample.healthStatus, sample.dataSource);
      samples.push(sample);

      if (this.eventBus) {
        const correlationId = crypto.randomUUID();
        await this.eventBus
          .publish('cloudops:events:metrics', 'cloudops.metrics', 'metrics.ingested', sample, correlationId)
          .catch(() => undefined);

        if (svc.status !== sample.healthStatus) {
          await this.eventBus
            .publish(
              'cloudops:events:health',
              'cloudops.metrics',
              'service.health_changed',
              {
                serviceKey: svc.service_key,
                previousStatus: svc.status,
                currentStatus: sample.healthStatus,
                scenario: sample.scenario,
                dataSource: sample.dataSource,
              },
              correlationId,
            )
            .catch(() => undefined);
        }

        if (sample.healthStatus === 'UNHEALTHY') {
          await this.eventBus
            .publish(
              'cloudops:events:logs',
              'cloudops.logs',
              'logs.ingested',
              {
                serviceKey: svc.service_key,
                severity: 'ERROR',
                message: `[SIMULATED] Health check failure on ${svc.service_key}: error_rate=${sample.errorRatePercent}%, latency=${sample.latencyMs}ms`,
                requestId: correlationId,
                traceId: correlationId.replace(/-/g, ''),
                metadata: { scenario: sample.scenario, dataSource: 'SIMULATED' },
              },
              correlationId,
            )
            .catch(() => undefined);
        }
      }
    }
    return samples;
  }

  startSimulatorLoop(onError: (err: unknown) => void): void {
    if (env.SIMULATOR_ENABLED !== 'true') return;
    if (this.timer) return;
    this.timer = setInterval(() => {
      void this.runSimulationTick().catch(onError);
    }, env.SIMULATOR_INTERVAL_MS);
  }

  stopSimulatorLoop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
}
