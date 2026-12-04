import { describe, expect, it } from 'vitest';
import { evaluateRulesAgainstMetric, type AlertRule } from '../src/services/evaluator';

const SAMPLE_RULES: AlertRule[] = [
  {
    id: 'r1',
    name: 'High CPU',
    service_key: null,
    metric_name: 'cpu_percent',
    operator: 'GT',
    threshold_value: 85,
    severity: 'CRITICAL',
    is_enabled: true,
  },
  {
    id: 'r2',
    name: 'High Error Rate',
    service_key: 'payment-service',
    metric_name: 'error_rate_percent',
    operator: 'GT',
    threshold_value: 5,
    severity: 'CRITICAL',
    is_enabled: true,
  },
];

describe('Alert Evaluation Engine', () => {
  it('flags breached rules during payment-service outage', () => {
    const result = evaluateRulesAgainstMetric(SAMPLE_RULES, {
      serviceKey: 'payment-service',
      cpuPercent: 94.2,
      memoryPercent: 72,
      diskPercent: 40,
      latencyMs: 1850,
      errorRatePercent: 48.5,
      healthStatus: 'UNHEALTHY',
      dataSource: 'SIMULATED',
    });
    expect(result.breached).toHaveLength(2);
    expect(result.healthy).toHaveLength(0);
  });

  it('marks rules healthy after recovery', () => {
    const result = evaluateRulesAgainstMetric(SAMPLE_RULES, {
      serviceKey: 'payment-service',
      cpuPercent: 28,
      memoryPercent: 42,
      diskPercent: 35,
      latencyMs: 42,
      errorRatePercent: 0.1,
      healthStatus: 'HEALTHY',
      dataSource: 'SIMULATED',
    });
    expect(result.breached).toHaveLength(0);
    expect(result.healthy).toHaveLength(2);
  });
});
