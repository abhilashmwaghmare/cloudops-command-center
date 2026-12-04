export type SimulatorScenario =
  | 'NORMAL'
  | 'HIGH_CPU'
  | 'HIGH_MEMORY'
  | 'HIGH_LATENCY'
  | 'SERVICE_FAILURE'
  | 'RECOVERY';

export type HealthStatus = 'HEALTHY' | 'DEGRADED' | 'UNHEALTHY';

export interface SimulatedMetricSample {
  serviceKey: string;
  cpuPercent: number;
  memoryPercent: number;
  diskPercent: number;
  networkInMbps: number;
  networkOutMbps: number;
  latencyMs: number;
  errorRatePercent: number;
  requestsPerSec: number;
  healthStatus: HealthStatus;
  dataSource: 'SIMULATED';
  scenario: SimulatorScenario;
  recordedAt: string;
}

function rand(min: number, max: number): number {
  return Number((min + Math.random() * (max - min)).toFixed(2));
}

export function generateSimulatedSample(
  serviceKey: string,
  activeScenario: SimulatorScenario,
  targetServiceKey: string | null,
): SimulatedMetricSample {
  const isTarget = !targetServiceKey || targetServiceKey === serviceKey;
  const effectiveScenario: SimulatorScenario = isTarget ? activeScenario : 'NORMAL';

  let cpuPercent = rand(18, 46);
  let memoryPercent = rand(32, 58);
  let diskPercent = rand(28, 62);
  let networkInMbps = rand(12, 65);
  let networkOutMbps = rand(10, 58);
  let latencyMs = rand(18, 92);
  let errorRatePercent = rand(0.0, 0.45);
  let requestsPerSec = rand(45, 220);
  let healthStatus: HealthStatus = 'HEALTHY';

  switch (effectiveScenario) {
    case 'HIGH_CPU':
      cpuPercent = rand(88, 98.5);
      latencyMs = rand(180, 420);
      errorRatePercent = rand(1.2, 3.8);
      healthStatus = 'DEGRADED';
      break;
    case 'HIGH_MEMORY':
      memoryPercent = rand(89, 97.5);
      latencyMs = rand(150, 390);
      errorRatePercent = rand(1.0, 4.2);
      healthStatus = 'DEGRADED';
      break;
    case 'HIGH_LATENCY':
      latencyMs = rand(650, 1850);
      cpuPercent = rand(55, 78);
      errorRatePercent = rand(2.5, 6.5);
      healthStatus = 'DEGRADED';
      break;
    case 'SERVICE_FAILURE':
      cpuPercent = rand(91, 99.5);
      memoryPercent = rand(86, 96);
      latencyMs = rand(1600, 4500);
      errorRatePercent = rand(35, 68);
      requestsPerSec = rand(5, 35);
      healthStatus = 'UNHEALTHY';
      break;
    case 'RECOVERY':
      cpuPercent = rand(24, 42);
      memoryPercent = rand(38, 54);
      latencyMs = rand(28, 85);
      errorRatePercent = rand(0.0, 0.25);
      healthStatus = 'HEALTHY';
      break;
    case 'NORMAL':
    default:
      break;
  }

  return {
    serviceKey,
    cpuPercent,
    memoryPercent,
    diskPercent,
    networkInMbps,
    networkOutMbps,
    latencyMs,
    errorRatePercent,
    requestsPerSec,
    healthStatus,
    dataSource: 'SIMULATED',
    scenario: effectiveScenario,
    recordedAt: new Date().toISOString(),
  };
}
