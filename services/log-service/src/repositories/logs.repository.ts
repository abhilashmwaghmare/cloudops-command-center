import type { Pool } from 'pg';

export const OWNED_TABLE = 'logs.application_logs';

export interface LogQueryFilters {
  serviceKey?: string;
  severity?: string;
  requestId?: string;
  traceId?: string;
  search?: string;
  from?: string;
  to?: string;
  limit?: number;
  offset?: number;
}

export class LogsRepository {
  constructor(private readonly db: Pool) {}

  async ping(): Promise<boolean> {
    const res = await this.db.query('SELECT 1 AS ok');
    return res.rowCount === 1;
  }

  async queryLogs(filters: LogQueryFilters) {
    const limit = Math.min(Math.max(filters.limit || 100, 1), 500);
    const offset = Math.max(filters.offset || 0, 0);
    const res = await this.db.query(
      `SELECT * FROM logs.application_logs
       WHERE ($1::text IS NULL OR service_key = $1)
         AND ($2::text IS NULL OR severity = $2)
         AND ($3::text IS NULL OR request_id = $3)
         AND ($4::text IS NULL OR trace_id = $4)
         AND ($5::text IS NULL OR message ILIKE '%' || $5 || '%')
         AND ($6::timestamptz IS NULL OR logged_at >= $6::timestamptz)
         AND ($7::timestamptz IS NULL OR logged_at <= $7::timestamptz)
       ORDER BY logged_at DESC
       LIMIT $8 OFFSET $9`,
      [
        filters.serviceKey || null,
        filters.severity || null,
        filters.requestId || null,
        filters.traceId || null,
        filters.search || null,
        filters.from || null,
        filters.to || null,
        limit,
        offset,
      ],
    );
    return res.rows;
  }

  async insertLog(input: {
    serviceKey: string;
    severity: 'DEBUG' | 'INFO' | 'WARN' | 'ERROR' | 'FATAL';
    message: string;
    requestId?: string | null;
    traceId?: string | null;
    environment?: string;
    metadata?: Record<string, unknown>;
  }) {
    const res = await this.db.query(
      `INSERT INTO logs.application_logs (
        service_key, severity, message, request_id, trace_id, environment, metadata
      ) VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb) RETURNING *`,
      [
        input.serviceKey,
        input.severity,
        input.message,
        input.requestId || null,
        input.traceId || null,
        input.environment || 'production',
        JSON.stringify(input.metadata || {}),
      ],
    );
    return res.rows[0];
  }

  async getStats() {
    const [bySeverity, byService] = await Promise.all([
      this.db.query(
        `SELECT severity, COUNT(*)::int AS count
         FROM logs.application_logs
         WHERE logged_at >= NOW() - INTERVAL '24 hours'
         GROUP BY severity ORDER BY count DESC`,
      ),
      this.db.query(
        `SELECT service_key,
                COUNT(*)::int AS total,
                SUM(CASE WHEN severity IN ('ERROR', 'FATAL') THEN 1 ELSE 0 END)::int AS errors,
                SUM(CASE WHEN severity = 'WARN' THEN 1 ELSE 0 END)::int AS warnings
         FROM logs.application_logs
         WHERE logged_at >= NOW() - INTERVAL '24 hours'
         GROUP BY service_key ORDER BY errors DESC, total DESC`,
      ),
    ]);
    return { window: '24h', bySeverity: bySeverity.rows, byService: byService.rows };
  }

  async listAuditLogs(limit = 100) {
    const res = await this.db.query(
      `SELECT * FROM logs.audit_logs ORDER BY created_at DESC LIMIT $1`,
      [Math.min(Math.max(limit, 1), 500)],
    );
    return res.rows;
  }

  async insertAuditLog(input: {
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
    const res = await this.db.query(
      `INSERT INTO logs.audit_logs (
        actor_id, actor_email, actor_role, action, resource_type, resource_id,
        request_id, ip_address, outcome, details
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb) RETURNING *`,
      [
        input.actorId || null,
        input.actorEmail,
        input.actorRole || null,
        input.action,
        input.resourceType,
        input.resourceId || null,
        input.requestId || null,
        input.ipAddress || null,
        input.outcome || 'SUCCESS',
        JSON.stringify(input.details || {}),
      ],
    );
    return res.rows[0];
  }
}
