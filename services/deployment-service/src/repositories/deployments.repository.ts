import type { Pool } from 'pg';

export const OWNED_TABLE = 'deployments.deployments';

export interface DeploymentRow {
  id: string;
  service_key: string;
  version: string;
  git_commit_sha: string;
  environment: 'dev' | 'staging' | 'production';
  status: string;
  initiated_by: string | null;
  initiated_by_email: string;
  rollback_of_id: string | null;
  release_notes: string | null;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export class DeploymentsRepository {
  constructor(private readonly db: Pool) {}

  async ping(): Promise<boolean> {
    const res = await this.db.query('SELECT 1 AS ok');
    return res.rowCount === 1;
  }

  async listDeployments(filters: { serviceKey?: string; environment?: string; status?: string }) {
    const res = await this.db.query<DeploymentRow>(
      `SELECT * FROM deployments.deployments
       WHERE ($1::text IS NULL OR service_key = $1)
         AND ($2::text IS NULL OR environment = $2)
         AND ($3::text IS NULL OR status = $3)
       ORDER BY created_at DESC LIMIT 200`,
      [filters.serviceKey || null, filters.environment || null, filters.status || null],
    );
    return res.rows;
  }

  async getById(id: string) {
    const [dep, approvals, events] = await Promise.all([
      this.db.query<DeploymentRow>(`SELECT * FROM deployments.deployments WHERE id = $1 LIMIT 1`, [id]),
      this.db.query(`SELECT * FROM deployments.deployment_approvals WHERE deployment_id = $1 ORDER BY created_at ASC`, [id]),
      this.db.query(`SELECT * FROM deployments.deployment_events WHERE deployment_id = $1 ORDER BY created_at ASC`, [id]),
    ]);
    if (!dep.rows[0]) return null;
    return { ...dep.rows[0], approvals: approvals.rows, events: events.rows };
  }

  async createDeployment(input: {
    serviceKey: string;
    version: string;
    gitCommitSha: string;
    environment: 'dev' | 'staging' | 'production';
    status: string;
    initiatedBy?: string | null;
    initiatedByEmail: string;
    rollbackOfId?: string | null;
    releaseNotes?: string | null;
  }): Promise<DeploymentRow> {
    const startedAt = input.status === 'SUCCEEDED' ? new Date().toISOString() : null;
    const completedAt = input.status === 'SUCCEEDED' ? new Date().toISOString() : null;
    const res = await this.db.query<DeploymentRow>(
      `INSERT INTO deployments.deployments (
        service_key, version, git_commit_sha, environment, status,
        initiated_by, initiated_by_email, rollback_of_id, release_notes, started_at, completed_at
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
      [
        input.serviceKey,
        input.version,
        input.gitCommitSha,
        input.environment,
        input.status,
        input.initiatedBy || null,
        input.initiatedByEmail,
        input.rollbackOfId || null,
        input.releaseNotes || null,
        startedAt,
        completedAt,
      ],
    );
    await this.recordEvent(res.rows[0].id, 'CREATED', `Deployment ${input.version} (${input.environment}) initialized with status ${input.status}`);
    return res.rows[0];
  }

  async recordApproval(
    deploymentId: string,
    approverId: string | null,
    approverEmail: string,
    decision: 'APPROVED' | 'REJECTED',
    comment?: string,
  ) {
    await this.db.query(
      `INSERT INTO deployments.deployment_approvals (deployment_id, approver_id, approver_email, decision, comment)
       VALUES ($1, $2, $3, $4, $5)`,
      [deploymentId, approverId, approverEmail, decision, comment || null],
    );
  }

  async updateStatus(id: string, status: string, stageMessage: string): Promise<DeploymentRow | null> {
    const res = await this.db.query<DeploymentRow>(
      `UPDATE deployments.deployments
       SET status = $2,
           started_at = COALESCE(started_at, CASE WHEN $2 IN ('DEPLOYING', 'SUCCEEDED', 'FAILED') THEN NOW() ELSE NULL END),
           completed_at = CASE WHEN $2 IN ('SUCCEEDED', 'FAILED', 'REJECTED', 'ROLLED_BACK') THEN NOW() ELSE completed_at END
       WHERE id = $1 RETURNING *`,
      [id, status],
    );
    if (!res.rows[0]) return null;
    await this.recordEvent(id, status, stageMessage);
    return res.rows[0];
  }

  async recordEvent(deploymentId: string, stage: string, message: string) {
    await this.db.query(
      `INSERT INTO deployments.deployment_events (deployment_id, stage, message) VALUES ($1, $2, $3)`,
      [deploymentId, stage, message],
    );
  }
}
