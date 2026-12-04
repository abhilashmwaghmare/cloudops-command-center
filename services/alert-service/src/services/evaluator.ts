export interface AlertRule {
  id: string;
  name: string;
  service_key: string | null;
  metric_name: 'cpu_percent' | 'memory_percent' | 'disk_percent' | 'latency_ms' | 'error_rate_percent' | 'health_status';
  operator: 'GT' | 'GTE' | 'LT' | 'EQ' | 'NEQ';
  threshold_value: number;
  severity: 'CRITICAL' | 'WARNING' | 'INFO';
  is_enabled: boolean;
}

export interface IncomingMetricEvent {
  serviceKey: string;
  cpuPercent: number;
  memoryPercent: number;
  diskPercent: number;
  latencyMs: number;
  errorRatePercent: number;
  healthStatus: 'HEALTHY' | 'DEGRADED' | 'UNHEALTHY';
  dataSource: string;
}

export function extractMetricValue(metric: IncomingMetricEvent, metricName: AlertRule['metric_name']): number {
  switch (metricName) {
    case 'cpu_percent':
      return metric.cpuPercent;
    case 'memory_percent':
      return metric.memoryPercent;
    case 'disk_percent':
      return metric.diskPercent;
    case 'latency_ms':
      return metric.latencyMs;
    case 'error_rate_percent':
      return metric.errorRatePercent;
    case 'health_status':
      return metric.healthStatus === 'UNHEALTHY' ? 0 : metric.healthStatus === 'DEGRADED' ? 1 : 2;
  }
}

export function isRuleBreached(value: number, operator: AlertRule['operator'], threshold: number): boolean {
  switch (operator) {
    case 'GT':
      return value > threshold;
    case 'GTE':
      return value >= threshold;
    case 'LT':
      return value < threshold;
    case 'EQ':
      return value === threshold;
    case 'NEQ':
      return value !== threshold;
  }
}

export function evaluateRulesAgainstMetric(rules: AlertRule[], metric: IncomingMetricEvent) {
  const breached: Array<{ rule: AlertRule; value: number }> = [];
  const healthy: Array<{ rule: AlertRule; value: number }> = [];

  for (const rule of rules) {
    if (!rule.is_enabled) continue;
    if (rule.service_key && rule.service_key !== metric.serviceKey) continue;

    const value = extractMetricValue(metric, rule.metric_name);
    if (isRuleBreached(value, rule.operator, Number(rule.threshold_value))) {
      breached.push({ rule, value });
    } else {
      healthy.push({ rule, value });
    }
  }

  return { breached, healthy };
}
