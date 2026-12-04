import crypto from 'node:crypto';
import type { Pool } from 'pg';

export const OWNED_TABLE = 'users.profiles';

export interface UserProfileRow {
  id: string;
  email: string;
  full_name: string;
  job_title: string | null;
  role_code: string | null;
  role_name: string | null;
  status: string;
  created_at: string;
}

export class UsersRepository {
  constructor(private readonly db: Pool) {}

  async ping(): Promise<boolean> {
    const res = await this.db.query('SELECT 1 AS ok');
    return res.rowCount === 1;
  }

  async listUsers(search?: string): Promise<UserProfileRow[]> {
    const res = await this.db.query<UserProfileRow>(
      `SELECT p.id, p.email, p.full_name, p.job_title, r.code AS role_code, r.name AS role_name, p.status, p.created_at
       FROM users.profiles p
       LEFT JOIN users.roles r ON r.id = p.role_id
       WHERE ($1::text IS NULL OR p.full_name ILIKE '%' || $1 || '%' OR p.email ILIKE '%' || $1 || '%')
       ORDER BY p.created_at DESC`,
      [search || null],
    );
    return res.rows;
  }

  async getUserById(id: string): Promise<UserProfileRow | null> {
    const res = await this.db.query<UserProfileRow>(
      `SELECT p.id, p.email, p.full_name, p.job_title, r.code AS role_code, r.name AS role_name, p.status, p.created_at
       FROM users.profiles p
       LEFT JOIN users.roles r ON r.id = p.role_id
       WHERE p.id = $1 LIMIT 1`,
      [id],
    );
    return res.rows[0] || null;
  }

  async createUser(input: {
    id?: string;
    email: string;
    fullName: string;
    jobTitle?: string;
    roleCode?: string;
  }): Promise<UserProfileRow> {
    const roleRes = await this.db.query<{ id: string }>(
      `SELECT id FROM users.roles WHERE code = $1 LIMIT 1`,
      [input.roleCode || 'DEVOPS_ENGINEER'],
    );
    const id = input.id || crypto.randomUUID();
    const res = await this.db.query<{ id: string }>(
      `INSERT INTO users.profiles (id, email, full_name, job_title, role_id)
       VALUES ($1, LOWER($2), $3, $4, $5)
       RETURNING id`,
      [id, input.email, input.fullName, input.jobTitle || 'DevOps Engineer', roleRes.rows[0]?.id || null],
    );
    return (await this.getUserById(res.rows[0].id))!;
  }

  async updateUser(
    id: string,
    patch: { fullName?: string; jobTitle?: string; status?: string; roleCode?: string },
  ): Promise<UserProfileRow | null> {
    let roleId: string | null = null;
    if (patch.roleCode) {
      const roleRes = await this.db.query<{ id: string }>(`SELECT id FROM users.roles WHERE code = $1`, [
        patch.roleCode,
      ]);
      roleId = roleRes.rows[0]?.id || null;
    }

    const res = await this.db.query(
      `UPDATE users.profiles
       SET full_name = COALESCE($2, full_name),
           job_title = COALESCE($3, job_title),
           status = COALESCE($4, status),
           role_id = COALESCE($5, role_id)
       WHERE id = $1
       RETURNING id`,
      [id, patch.fullName || null, patch.jobTitle || null, patch.status || null, roleId],
    );
    if (res.rowCount === 0) return null;
    return this.getUserById(id);
  }

  async deleteUser(id: string): Promise<boolean> {
    const res = await this.db.query(`DELETE FROM users.profiles WHERE id = $1`, [id]);
    return (res.rowCount || 0) > 0;
  }

  async listActivity(userId: string) {
    const res = await this.db.query(
      `SELECT id, user_id, action, target_type, target_id, details, created_at
       FROM users.activity_history WHERE user_id = $1 ORDER BY created_at DESC LIMIT 50`,
      [userId],
    );
    return res.rows;
  }

  async recordActivity(
    userId: string,
    action: string,
    targetType?: string,
    targetId?: string,
    details: Record<string, unknown> = {},
  ) {
    const res = await this.db.query(
      `INSERT INTO users.activity_history (user_id, action, target_type, target_id, details)
       VALUES ($1, $2, $3, $4, $5::jsonb)
       RETURNING *`,
      [userId, action, targetType || null, targetId || null, JSON.stringify(details)],
    );
    return res.rows[0];
  }

  async listTeams() {
    const res = await this.db.query(
      `SELECT t.*, COUNT(tm.user_id)::int AS member_count
       FROM users.teams t
       LEFT JOIN users.team_members tm ON tm.team_id = t.id
       GROUP BY t.id
       ORDER BY t.name ASC`,
    );
    return res.rows;
  }

  async createTeam(input: { name: string; description?: string; oncallChannel?: string }) {
    const slug = input.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    const res = await this.db.query(
      `INSERT INTO users.teams (name, slug, description, oncall_channel)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [input.name, slug, input.description || null, input.oncallChannel || null],
    );
    return res.rows[0];
  }

  async addTeamMember(teamId: string, userId: string, teamRole = 'MEMBER') {
    await this.db.query(
      `INSERT INTO users.team_members (team_id, user_id, team_role)
       VALUES ($1, $2, $3)
       ON CONFLICT (team_id, user_id) DO UPDATE SET team_role = EXCLUDED.team_role`,
      [teamId, userId, teamRole],
    );
  }

  async removeTeamMember(teamId: string, userId: string) {
    await this.db.query(`DELETE FROM users.team_members WHERE team_id = $1 AND user_id = $2`, [teamId, userId]);
  }

  async listRoles() {
    const res = await this.db.query(`SELECT * FROM users.roles ORDER BY code ASC`);
    return res.rows;
  }

  async listPermissions() {
    const res = await this.db.query(`SELECT * FROM users.permissions ORDER BY resource, action ASC`);
    return res.rows;
  }
}
