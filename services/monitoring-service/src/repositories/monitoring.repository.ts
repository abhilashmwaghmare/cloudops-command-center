import type { Pool } from 'pg';
import type { SimulatedMetricSample, SimulatorScenario } from '../services/simulator.engine';

export const OWNED_TABLE = 'monitoring.monitored_services';

export interface MonitoredServiceRow {
  id: string;
  service_key: string;
  display_name: string;
  runtime: string;
  environment: string;
  version: string;
  owner_team: string;
  status: string;
  data_source: string;
  last_heartbeat_at: string;
}

export class MonitoringRepository {
  constructor(private readonly db: Pool) {}

  async ping(): Promise<boolean> {
    const res = await this.db.query('SELECT 1 AS ok');
    return res.rowCount === 1;
  }

  async listServices(): Promise<MonitoredServiceRow[]> {
    const res = await this.db.query<MonitoredServiceRow>(
      `SELECT * FROM monitoring.monitored_services ORDER BY service_key ASC`,
    );
    return res.rows;
  }

  async getServiceByKey(serviceKey: string): Promise<MonitoredServiceRow | null> {
    const res = await this.db.query<MonitoredServiceRow>(
      `SELECT * FROM monitoring.monitored_services WHERE service_key = $1 LIMIT 1`,
      [serviceKey],
    );
    return res.rows[0] || null;
  }

  async updateServiceStatus(serviceId: string, status: string, dataSource: string): Promise<void> {
    await this.db.query(
      `UPDATE monitoring.monitored_services
       SET status = $2, data_source = $3, last_heartbeat_at = NOW()
       WHERE id = $1`,
      [serviceId, status, dataSource],
    );
  }

  async insertMetricSnapshot(serviceId: string, sample: SimulatedMetricSample): Promise<void> {
    await this.db.query(
      `INSERT INTO monitoring.metric_snapshots (
        service_id, cpu_percent, memory_percent, disk_percent,
        network_in_mbps, network_out_mbps, latency_ms, error_rate_percent,
        requests_per_sec, health_status, data_source, scenario, recorded_at
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
      [
        serviceId,
        sample.cpuPercent,
        sample.memoryPercent,
        sample.diskPercent,
        sample.networkInMbps,
        sample.networkOutMbps,
        sample.latencyMs,
        sample.errorRatePercent,
        sample.requestsPerSec,
        sample.healthStatus,
        sample.dataSource,
        sample.scenario,
        sample.recordedAt,
      ],
    );
  }

  async getRecentMetrics(serviceKey?: string, limit = 100) {
    const res = await this.db.query(
      `SELECT ms.service_key, ms.display_name, snap.*
       FROM monitoring.metric_snapshots snap
       JOIN monitoring.monitored_services ms ON ms.id = snap.service_id
       WHERE ($1::text IS NULL OR ms.service_key = $1)
       ORDER BY snap.recorded_at DESC
       LIMIT $2`,
      [serviceKey || null, Math.min(limit, 500)],
    );
    return res.rows;
  }

  async getSimulatorState(): Promise<{
    active_scenario: SimulatorScenario;
    target_service_key: string | null;
    triggered_by: string;
    updated_at: string;
  }> {
    const res = await this.db.query(`SELECT * FROM monitoring.simulator_state WHERE id = 1`);
    return (
      res.rows[0] || {
        active_scenario: 'NORMAL',
        target_service_key: 'payment-service',
        triggered_by: 'system',
        updated_at: new Date().toISOString(),
      }
    );
  }

  async setSimulatorState(scenario: SimulatorScenario, targetServiceKey: string | null, triggeredBy: string) {
    const res = await this.db.query(
      `INSERT INTO monitoring.simulator_state (id, active_scenario, target_service_key, triggered_by, updated_at)
       VALUES (1, $1, $2, $3, NOW())
       ON CONFLICT (id) DO UPDATE
         SET active_scenario = EXCLUDED.active_scenario,
             target_service_key = EXCLUDED.target_service_key,
             triggered_by = EXCLUDED.triggered_by,
             updated_at = NOW()
       RETURNING *`,
      [scenario, targetServiceKey, triggeredBy],
    );
    return res.rows[0];
  }
}
