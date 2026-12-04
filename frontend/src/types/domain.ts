export type AppMode = 'LOCAL_MODE' | 'AWS_MODE';
export type DataSource = 'SIMULATED' | 'AWS_CLOUDWATCH' | 'LIVE_PROBE';
export type HealthStatus = 'HEALTHY' | 'DEGRADED' | 'UNHEALTHY' | 'MAINTENANCE';
export type AlertSeverity = 'CRITICAL' | 'WARNING' | 'INFO';
export type IncidentPriority = 'P1' | 'P2' | 'P3' | 'P4';

export interface MonitoredService {
  id: string;
  service_key: string;
  display_name: string;
  runtime: string;
  version: string;
  owner_team: string;
  status: HealthStatus;
  data_source: DataSource;
}

export interface MetricSnapshot {
  service_key: string;
  cpu_percent: number;
  memory_percent: number;
  disk_percent: number;
  network_in_mbps: number;
  network_out_mbps: number;
  latency_ms: number;
  error_rate_percent: number;
  health_status: HealthStatus;
  data_source: DataSource;
  recorded_at: string;
}
