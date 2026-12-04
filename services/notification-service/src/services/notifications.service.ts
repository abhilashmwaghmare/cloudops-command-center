import { env } from '../config/env';
import { NotificationsRepository } from '../repositories/notifications.repository';

export class NotificationsService {
  constructor(private readonly repository: NotificationsRepository) {}

  async getServiceMetadata() {
    return {
      service: env.SERVICE_NAME,
      domain: 'notifications',
      appMode: env.APP_MODE,
      ownedSchema: "notifications",
      apiPrefixes: ["/api/v1/notifications", "/socket.io"],
      summary: "Socket.IO real-time notifications, event bus consumers, in-app inbox, and pluggable email delivery",
      status: 'OPERATIONAL',
    };
  }
}
