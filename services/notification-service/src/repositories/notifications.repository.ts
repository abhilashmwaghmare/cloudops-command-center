import type { Pool } from 'pg';

export const OWNED_TABLE = 'notifications.notifications';

export class NotificationsRepository {
  constructor(private readonly db: Pool) {}

  async ping(): Promise<boolean> {
    const res = await this.db.query('SELECT 1 AS ok');
    return res.rowCount === 1;
  }

  async listNotifications(filters: { recipientId?: string | null; unreadOnly?: boolean; limit?: number }) {
    const limit = Math.min(Math.max(filters.limit || 50, 1), 200);
    const res = await this.db.query(
      `SELECT * FROM notifications.notifications
       WHERE ($1::uuid IS NULL OR recipient_id IS NULL OR recipient_id = $1)
         AND ($2::boolean = FALSE OR is_read = FALSE)
       ORDER BY created_at DESC LIMIT $3`,
      [filters.recipientId || null, Boolean(filters.unreadOnly), limit],
    );
    return res.rows;
  }

  async createNotification(input: {
    recipientId?: string | null;
    recipientRole?: string | null;
    category: 'ALERT' | 'INCIDENT' | 'DEPLOYMENT' | 'SYSTEM' | 'SECURITY';
    severity: 'CRITICAL' | 'WARNING' | 'INFO' | 'SUCCESS';
    title: string;
    message: string;
    sourceService: string;
    linkPath?: string | null;
  }) {
    const res = await this.db.query(
      `INSERT INTO notifications.notifications (
        recipient_id, recipient_role, category, severity, title, message, source_service, link_path
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [
        input.recipientId || null,
        input.recipientRole || null,
        input.category,
        input.severity,
        input.title,
        input.message,
        input.sourceService,
        input.linkPath || null,
      ],
    );
    return res.rows[0];
  }

  async markRead(id: string) {
    const res = await this.db.query(
      `UPDATE notifications.notifications SET is_read = TRUE, read_at = NOW() WHERE id = $1 RETURNING *`,
      [id],
    );
    return res.rows[0] || null;
  }

  async markAllRead(recipientId?: string | null) {
    const res = await this.db.query(
      `UPDATE notifications.notifications
       SET is_read = TRUE, read_at = NOW()
       WHERE is_read = FALSE AND ($1::uuid IS NULL OR recipient_id IS NULL OR recipient_id = $1)`,
      [recipientId || null],
    );
    return res.rowCount || 0;
  }

  async getPreferences(userId: string) {
    const res = await this.db.query(
      `SELECT * FROM notifications.notification_preferences WHERE user_id = $1`,
      [userId],
    );
    return (
      res.rows[0] || {
        user_id: userId,
        email_enabled: true,
        in_app_enabled: true,
        min_severity: 'WARNING',
      }
    );
  }

  async upsertPreferences(
    userId: string,
    patch: { emailEnabled?: boolean; inAppEnabled?: boolean; minSeverity?: 'CRITICAL' | 'WARNING' | 'INFO' },
  ) {
    const res = await this.db.query(
      `INSERT INTO notifications.notification_preferences (user_id, email_enabled, in_app_enabled, min_severity)
       VALUES ($1, COALESCE($2, TRUE), COALESCE($3, TRUE), COALESCE($4, 'WARNING'))
       ON CONFLICT (user_id) DO UPDATE
         SET email_enabled = COALESCE($2, notifications.notification_preferences.email_enabled),
             in_app_enabled = COALESCE($3, notifications.notification_preferences.in_app_enabled),
             min_severity = COALESCE($4, notifications.notification_preferences.min_severity),
             updated_at = NOW()
       RETURNING *`,
      [userId, patch.emailEnabled ?? null, patch.inAppEnabled ?? null, patch.minSeverity ?? null],
    );
    return res.rows[0];
  }

  async recordEmailDelivery(input: {
    notificationId: string | null;
    recipientEmail: string;
    provider: string;
    subject: string;
    status: string;
    errorMessage?: string;
  }) {
    await this.db.query(
      `INSERT INTO notifications.email_deliveries (
        notification_id, recipient_email, provider, subject, status, error_message
      ) VALUES ($1,$2,$3,$4,$5,$6)`,
      [
        input.notificationId,
        input.recipientEmail,
        input.provider,
        input.subject,
        input.status,
        input.errorMessage || null,
      ],
    );
  }
}
