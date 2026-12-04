import type { Pool } from 'pg';

export const OWNED_TABLE = 'notifications.notifications';

export class NotificationsRepository {
  constructor(private readonly db?: Pool) {}

  async ping(): Promise<boolean> {
    if (!this.db) return true;
    const result = await this.db.query('SELECT 1 AS ok');
    return result.rowCount === 1;
  }
}
