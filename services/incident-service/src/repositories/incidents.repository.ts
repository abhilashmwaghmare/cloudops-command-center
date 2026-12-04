import type { Pool } from 'pg';

export const OWNED_TABLE = 'incidents.incidents';

export interface IncidentRow {
  id: string;
  incident_code: string;
  title: string;
  description: string;
  service_key: string;
  linked_alert_id: string | null;
  priority: 'P1' | 'P2' | 'P3' | 'P4';
  status: 'OPEN' | 'INVESTIGATING' | 'MITIGATED' | 'RESOLVED' | 'POSTMORTEM';
  assignee_id: string | null;
  assignee_email: string | null;
  reporter_email: string;
  resolution_notes: string | null;
  acknowledged_at: string | null;
  resolved_at: string | null;
  created_at: string;
  updated_at: string;
}

export class IncidentsRepository {
  constructor(private readonly db: Pool) {}

  async ping(): Promise<boolean> {
    const res = await this.db.query('SELECT 1 AS ok');
    return res.rowCount === 1;
  }

  async listIncidents(filters: { status?: string; priority?: string; serviceKey?: string }) {
    const res = await this.db.query<IncidentRow>(
      `SELECT * FROM incidents.incidents
       WHERE ($1::text IS NULL OR status = $1)
         AND ($2::text IS NULL OR priority = $2)
         AND ($3::text IS NULL OR service_key = $3)
       ORDER BY created_at DESC LIMIT 200`,
      [filters.status || null, filters.priority || null, filters.serviceKey || null],
    );
    return res.rows;
  }

  async getById(id: string) {
    const [inc, timeline, notes] = await Promise.all([
      this.db.query<IncidentRow>(`SELECT * FROM incidents.incidents WHERE id = $1 LIMIT 1`, [id]),
      this.db.query(`SELECT * FROM incidents.incident_timeline WHERE incident_id = $1 ORDER BY created_at ASC`, [id]),
      this.db.query(`SELECT * FROM incidents.incident_notes WHERE incident_id = $1 ORDER BY created_at ASC`, [id]),
    ]);
    if (!inc.rows[0]) return null;
    return { ...inc.rows[0], timeline: timeline.rows, notes: notes.rows };
  }

  async createIncident(input: {
    incidentCode: string;
    title: string;
    description: string;
    serviceKey: string;
    linkedAlertId?: string | null;
    priority: 'P1' | 'P2' | 'P3' | 'P4';
    assigneeEmail?: string | null;
    reporterEmail: string;
  }): Promise<IncidentRow> {
    const res = await this.db.query<IncidentRow>(
      `INSERT INTO incidents.incidents (
        incident_code, title, description, service_key, linked_alert_id,
        priority, assignee_email, reporter_email
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [
        input.incidentCode,
        input.title,
        input.description,
        input.serviceKey,
        input.linkedAlertId || null,
        input.priority,
        input.assigneeEmail || null,
        input.reporterEmail,
      ],
    );
    await this.addTimelineEntry(
      res.rows[0].id,
      'CREATED',
      input.reporterEmail,
      `Incident ${input.incidentCode} opened (${input.priority}) affecting ${input.serviceKey}`,
    );
    return res.rows[0];
  }

  async updateIncident(id: string, patch: { title?: string; description?: string; priority?: string }) {
    const res = await this.db.query<IncidentRow>(
      `UPDATE incidents.incidents
       SET title = COALESCE($2, title),
           description = COALESCE($3, description),
           priority = COALESCE($4, priority)
       WHERE id = $1 RETURNING *`,
      [id, patch.title || null, patch.description || null, patch.priority || null],
    );
    return res.rows[0] || null;
  }

  async assignIncident(id: string, assigneeEmail: string, actorEmail: string) {
    const res = await this.db.query<IncidentRow>(
      `UPDATE incidents.incidents
       SET assignee_email = $2,
           status = CASE WHEN status = 'OPEN' THEN 'INVESTIGATING' ELSE status END,
           acknowledged_at = COALESCE(acknowledged_at, NOW())
       WHERE id = $1 RETURNING *`,
      [id, assigneeEmail],
    );
    if (!res.rows[0]) return null;
    await this.addTimelineEntry(id, 'ASSIGNED', actorEmail, `Assigned to ${assigneeEmail}`);
    return res.rows[0];
  }

  async transitionStatus(id: string, status: IncidentRow['status'], actorEmail: string, note?: string) {
    const res = await this.db.query<IncidentRow>(
      `UPDATE incidents.incidents
       SET status = $2,
           acknowledged_at = CASE WHEN $2 IN ('INVESTIGATING', 'MITIGATED', 'RESOLVED') THEN COALESCE(acknowledged_at, NOW()) ELSE acknowledged_at END,
           resolved_at = CASE WHEN $2 IN ('RESOLVED', 'POSTMORTEM') THEN COALESCE(resolved_at, NOW()) ELSE resolved_at END
       WHERE id = $1 RETURNING *`,
      [id, status],
    );
    if (!res.rows[0]) return null;
    await this.addTimelineEntry(id, 'STATUS_CHANGED', actorEmail, note || `Status updated to ${status}`);
    return res.rows[0];
  }

  async resolveIncident(id: string, actorEmail: string, resolutionNotes: string) {
    const res = await this.db.query<IncidentRow>(
      `UPDATE incidents.incidents
       SET status = 'RESOLVED',
           resolution_notes = $2,
           resolved_at = NOW(),
           acknowledged_at = COALESCE(acknowledged_at, NOW())
       WHERE id = $1 RETURNING *`,
      [id, resolutionNotes],
    );
    if (!res.rows[0]) return null;
    await this.addTimelineEntry(id, 'RESOLVED', actorEmail, `Resolved: ${resolutionNotes}`);
    return res.rows[0];
  }

  async addTimelineEntry(
    incidentId: string,
    eventType: string,
    actorEmail: string,
    summary: string,
    metadata: Record<string, unknown> = {},
  ) {
    const res = await this.db.query(
      `INSERT INTO incidents.incident_timeline (incident_id, event_type, actor_email, summary, metadata)
       VALUES ($1, $2, $3, $4, $5::jsonb) RETURNING *`,
      [incidentId, eventType, actorEmail, summary, JSON.stringify(metadata)],
    );
    return res.rows[0];
  }

  async addNote(incidentId: string, authorEmail: string, body: string) {
    const res = await this.db.query(
      `INSERT INTO incidents.incident_notes (incident_id, author_email, body) VALUES ($1, $2, $3) RETURNING *`,
      [incidentId, authorEmail, body],
    );
    return res.rows[0];
  }
}
