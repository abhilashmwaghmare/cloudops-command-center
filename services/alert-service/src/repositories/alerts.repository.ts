import type { Pool } from 'pg';
import type { AlertRule } from '../services/evaluator';

export const OWNED_TABLE = 'alerts.alerts';

export class AlertsRepository {
  constructor(private readonly db: Pool) {}

  async ping(): Promise<boolean> {
    const res = await this.db.query('SELECT 1 AS ok');
    return res.rowCount === 1;
  }

  async listRules(): Promise<AlertRule[]> {
    const res = await this.db.query<AlertRule>(`SELECT * FROM alerts.alert_rules ORDER BY severity, name ASC`);
    return res.rows;
  }

  async createRule(input: {
    name: string;
    serviceKey?: string | null;
    metricName: AlertRule['metric_name'];
    operator: AlertRule['operator'];
    thresholdValue: number;
    severity: AlertRule['severity'];
    createdBy?: string | null;
  }) {
    const res = await this.db.query(
      `INSERT INTO alerts.alert_rules (name, service_key, metric_name, operator, threshold_value, severity, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [
        input.name,
        input.serviceKey || null,
        input.metricName,
        input.operator,
        input.thresholdValue,
        input.severity,
        input.createdBy || null,
      ],
    );
    return res.rows[0];
  }

  async updateRule(id: string, patch: { thresholdValue?: number; severity?: string; isEnabled?: boolean }) {
    const res = await this.db.query(
      `UPDATE alerts.alert_rules
       SET threshold_value = COALESCE($2, threshold_value),
           severity = COALESCE($3, severity),
           is_enabled = COALESCE($4, is_enabled)
       WHERE id = $1 RETURNING *`,
      [id, patch.thresholdValue ?? null, patch.severity ?? null, patch.isEnabled ?? null],
    );
    return res.rows[0] || null;
  }

  async deleteRule(id: string): Promise<boolean> {
    const res = await this.db.query(`DELETE FROM alerts.alert_rules WHERE id = $1`, [id]);
    return (res.rowCount || 0) > 0;
  }

  async listAlerts(filters: { status?: string; severity?: string; serviceKey?: string }) {
    const res = await this.db.query(
      `SELECT * FROM alerts.alerts
       WHERE ($1::text IS NULL OR status = $1)
         AND ($2::text IS NULL OR severity = $2)
         AND ($3::text IS NULL OR service_key = $3)
       ORDER BY created_at DESC LIMIT 200`,
      [filters.status || null, filters.severity || null, filters.serviceKey || null],
    );
    return res.rows;
  }

  async getAlertById(id: string) {
    const res = await this.db.query(`SELECT * FROM alerts.alerts WHERE id = $1 LIMIT 1`, [id]);
    return res.rows[0] || null;
  }

  async upsertActiveAlert(input: {
    ruleId: string | null;
    serviceKey: string;
    title: string;
    message: string;
    severity: string;
    metricValue: number | null;
    thresholdValue: number | null;
    dataSource: string;
  }) {
    if (input.ruleId) {
      const existing = await this.db.query(
        `SELECT * FROM alerts.alerts
         WHERE rule_id = $1 AND service_key = $2 AND status IN ('OPEN', 'ACKNOWLEDGED') LIMIT 1`,
        [input.ruleId, input.serviceKey],
      );
      if (existing.rows[0]) {
        const updated = await this.db.query(
          `UPDATE alerts.alerts
           SET metric_value = $2, breach_count = breach_count + 1, last_seen_at = NOW()
           WHERE id = $1 RETURNING *`,
          [existing.rows[0].id, input.metricValue],
        );
        return { alert: updated.rows[0], created: false };
      }
    }

    const inserted = await this.db.query(
      `INSERT INTO alerts.alerts (
        rule_id, service_key, title, message, severity, metric_value, threshold_value, data_source
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [
        input.ruleId,
        input.serviceKey,
        input.title,
        input.message,
        input.severity,
        input.metricValue,
        input.thresholdValue,
        input.dataSource,
      ],
    );
    await this.recordAlertEvent(inserted.rows[0].id, 'TRIGGERED', null, input.message);
    return { alert: inserted.rows[0], created: true };
  }

  async autoResolveRuleAlert(ruleId: string, serviceKey: string) {
    const res = await this.db.query(
      `UPDATE alerts.alerts
       SET status = 'RESOLVED', resolved_at = NOW()
       WHERE rule_id = $1 AND service_key = $2 AND status IN ('OPEN', 'ACKNOWLEDGED')
       RETURNING *`,
      [ruleId, serviceKey],
    );
    if (res.rows[0]) {
      await this.recordAlertEvent(res.rows[0].id, 'AUTO_RESOLVED', null, 'Metric returned within healthy threshold');
    }
    return res.rows[0] || null;
  }

  async acknowledgeAlert(id: string, actorId?: string | null, note?: string) {
    const res = await this.db.query(
      `UPDATE alerts.alerts
       SET status = 'ACKNOWLEDGED', acknowledged_by = $2, acknowledged_at = NOW()
       WHERE id = $1 AND status = 'OPEN' RETURNING *`,
      [id, actorId || null],
    );
    if (res.rows[0]) {
      await this.recordAlertEvent(id, 'ACKNOWLEDGED', actorId || null, note || 'Alert acknowledged by operator');
    }
    return res.rows[0] || null;
  }

  async resolveAlert(id: string, actorId?: string | null, note?: string) {
    const res = await this.db.query(
      `UPDATE alerts.alerts
       SET status = 'RESOLVED', resolved_by = $2, resolved_at = NOW()
       WHERE id = $1 AND status IN ('OPEN', 'ACKNOWLEDGED') RETURNING *`,
      [id, actorId || null],
    );
    if (res.rows[0]) {
      await this.recordAlertEvent(id, 'RESOLVED', actorId || null, note || 'Alert resolved by operator');
    }
    return res.rows[0] || null;
  }

  async recordAlertEvent(alertId: string, eventType: string, actorId: string | null, note: string) {
    await this.db.query(
      `INSERT INTO alerts.alert_events (alert_id, event_type, actor_id, note) VALUES ($1, $2, $3, $4)`,
      [alertId, eventType, actorId, note],
    );
  }
}
