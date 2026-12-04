import { describe, expect, it } from 'vitest';
import { CloudWatchAdapter } from '../src/services/cloudwatch.adapter';
import { generateSimulatedSample } from '../src/services/simulator.engine';

describe('Metrics Simulation Engine & CloudWatch Guard', () => {
  it('marks every simulated sample explicitly as SIMULATED', () => {
    const sample = generateSimulatedSample('payment-service', 'NORMAL', 'payment-service');
    expect(sample.dataSource).toBe('SIMULATED');
    expect(sample.healthStatus).toBe('HEALTHY');
  });

  it('triggers UNHEALTHY status and high error rate on SERVICE_FAILURE scenario', () => {
    const sample = generateSimulatedSample('payment-service', 'SERVICE_FAILURE', 'payment-service');
    expect(sample.healthStatus).toBe('UNHEALTHY');
    expect(sample.errorRatePercent).toBeGreaterThanOrEqual(35);
    expect(sample.dataSource).toBe('SIMULATED');
  });

  it('keeps non-target services healthy during targeted HIGH_CPU scenario', () => {
    const target = generateSimulatedSample('payment-service', 'HIGH_CPU', 'payment-service');
    const bystander = generateSimulatedSample('auth-service', 'HIGH_CPU', 'payment-service');
    expect(target.cpuPercent).toBeGreaterThanOrEqual(88);
    expect(bystander.healthStatus).toBe('HEALTHY');
  });

  it('disables CloudWatch cleanly in LOCAL_MODE without AWS credentials', async () => {
    const adapter = new CloudWatchAdapter();
    const result = await adapter.fetchEc2Metrics();
    expect(result.enabled).toBe(false);
    expect(result.dataSource).toBe('DISABLED');
  });
});
